import React, { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useCurrency, useAuth } from '../context';
import {
    Plus,
    Search,
    Users,
    Receipt,
    Calendar,
    ChevronRight,
    ChevronDown,
    Trash2,
    X,
    ChevronLeft,
    Globe,
    FileText,
    Check,
    AlertCircle,
    ArrowRight,
    UserPlus,
    Upload,
    DollarSign,
    CreditCard,
    Share2,
    Download,
    Pin,
    MoreVertical,
    Pencil,
    ExternalLink,
    Lock,
    ShieldCheck,
    Mail,
    Clock,
    Send,
    Crown,
    Eye,
    Shield
} from 'lucide-react';
import '../App.css';
import splitExpenseService from '../services/splitExpenseService';
import { config } from '../lib/config';

// Initial Seed Data for Split Groups
const INITIAL_SPLITS = [];

export const getBackendBaseUrl = () => {
    const envApi = config.api.baseUrl || (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_API_BASE_URL : '');
    if (envApi && (envApi.startsWith('http://') || envApi.startsWith('https://'))) {
        return envApi.replace(/\/api\/v1\/?$/, '').replace(/\/api\/?$/, '').replace(/\/+$/, '');
    }
    if (typeof window !== 'undefined') {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            return 'http://localhost:3000';
        }
        if (host.includes('cliksbusiness.com')) {
            return 'https://cliksbusiness.com';
        }
        return window.location.origin;
    }
    return 'http://localhost:3000';
};

export const resolveFileUrl = (filePath) => {
    if (!filePath) return '';
    // If it's already an external or local scheme, clean up any wrong domain
    if (filePath.startsWith('blob:') || filePath.startsWith('data:')) {
        return filePath;
    }
    const backendBase = getBackendBaseUrl();
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
        // If an old stored URL points to consumer domain cliks.beta-softnet.com, re-route it to proper backend host
        if (filePath.includes('cliks.beta-softnet.com/uploads/')) {
            const relPath = filePath.split('cliks.beta-softnet.com')[1];
            const cleanRel = relPath.startsWith('/uploads') ? `/api${relPath}` : relPath;
            return `${backendBase}${cleanRel}`;
        }
        return filePath;
    }
    const cleanPath = filePath.startsWith('/') ? filePath : `/uploads/${filePath}`;
    const normalizedPath = cleanPath.startsWith('/api/uploads') 
        ? cleanPath 
        : cleanPath.startsWith('/uploads')
            ? `/api${cleanPath}`
            : `/api/uploads/${cleanPath.replace(/^\/+/, '')}`;
    return `${backendBase}${normalizedPath}`;
};
export const getDirectAttachmentUrl = resolveFileUrl;
export const resolveAttachmentUrl = resolveFileUrl;

export const isPdfFile = (urlOrName = '') => {
    return /\.pdf(\?.*)?$/i.test(urlOrName);
};

export const isImageFile = (urlOrName = '') => {
    return /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(urlOrName);
};

export const openAttachmentInNewTab = (attachment) => {
    if (!attachment) return;
    const rawUrl = typeof attachment === 'string' ? attachment : attachment.url;
    const name = (typeof attachment === 'object' ? attachment.name : '') || 'Attachment Preview';
    if (!rawUrl) return;

    const fileUrl = resolveFileUrl(rawUrl);
    const isPdf = isPdfFile(fileUrl || name);

    if (isPdf) {
        window.open(fileUrl, '_blank', 'noopener,noreferrer');
    } else {
        const newTab = window.open('', '_blank');
        if (newTab) {
            newTab.document.write(`<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${name.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</title>
    <style>
        * {
            box-sizing: border-box;
        }
        html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            background-color: #0b0f19;
            display: flex;
            justify-content: center;
            align-items: center;
            overflow: auto;
        }
        img {
            max-width: 96vw;
            max-height: 96vh;
            object-fit: contain;
            border-radius: 8px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.6);
        }
    </style>
</head>
<body>
    <img src="${fileUrl}" alt="${name.replace(/"/g, '&quot;')}" />
</body>
</html>`);
            newTab.document.close();
        } else {
            window.open(fileUrl, '_blank');
        }
    }
};

export const getViewableUrl = (rawFilePath) => {
    if (!rawFilePath) return '';
    return resolveFileUrl(rawFilePath);
};

// Pure calculation function to compute total outlay across both list cards and details view
export const calculateGroupOutlay = (expenses) => {
    return (expenses || [])
        .filter(item => isPrimaryExpense(item))
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
};

export const formatCurrencyUniversal = (amount, currencyCode) => {
    const code = currencyCode || 'USD';
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: code,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    } catch {
        return `${code} ${parseFloat(amount || 0).toFixed(2)}`;
    }
};

export const BNX_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;

export const getParticipantName = (p) => {
    if (!p) return '';
    if (typeof p === 'string') {
        const withoutEmail = p.replace(/\s*\([^)]+@bnxmail\.com\)/i, '').trim();
        return withoutEmail || p;
    }
    return p.name || p.email?.split('@')[0] || 'Member';
};

export const getParticipantEmail = (p) => {
    if (!p) return '';
    if (typeof p === 'string') {
        const match = p.match(/\(([^)]+@bnxmail\.com)\)/i);
        return match ? match[1] : (p.includes('@bnxmail.com') ? p : '');
    }
    return p.email || '';
};

export const getParticipantRole = (p) => {
    if (!p) return 'viewer';
    if (typeof p === 'object') {
        if (p.isAdmin || p.role === 'admin') return 'admin';
        if (p.role) return p.role;
    }
    return 'editor';
};

export const getParticipantStatus = (p) => {
    if (!p) return 'accepted';
    if (typeof p === 'object' && p.status) return p.status;
    return 'accepted';
};

export const isParticipantAdmin = (p) => {
    if (!p) return false;
    if (typeof p === 'object') return !!p.isAdmin || p.role === 'admin';
    if (typeof p === 'string') {
        const lower = p.toLowerCase();
        return lower === 'you' || lower.includes('admin') || lower.startsWith('you ');
    }
    return false;
};

// Helper to find specific unsettled expenses paid by creditor for a debt
export const getEligibleExpensesForDebt = (debt, expenses = [], participants = []) => {
    if (!debt || !expenses) return [];
    
    // Non-settlement expenses paid by the creditor (debt.to)
    const creditorExpenses = expenses.filter(exp => 
        isPrimaryExpense(exp) &&
        exp.paidBy === debt.to
    );

    const pool = creditorExpenses.length > 0 ? creditorExpenses : expenses.filter(exp => isPrimaryExpense(exp));

    return pool.map(exp => {
        let memberShare = 0;
        if (exp.shares && exp.shares[debt.from] !== undefined) {
            memberShare = parseFloat(exp.shares[debt.from]) || 0;
        } else {
            const numParts = (participants && participants.length) || 1;
            memberShare = Math.round(((parseFloat(exp.amount) || 0) / numParts) * 100) / 100;
        }
        return {
            ...exp,
            memberShare: memberShare > 0 ? memberShare : (parseFloat(exp.amount) || 0)
        };
    });
};

export const isPrimaryExpense = (item) => {
    if (!item) return false;
    if (item.isSettlement === true || item.is_settlement === true) return false;
    if (item.type === 'SETTLEMENT' || item.type === 'REPAYMENT') return false;
    if (typeof item.title === 'string' && item.title.toLowerCase().trim().startsWith('settlement')) return false;
    return true;
};

export const isSettlementLinkedToExpense = (settlement, exp, allPrimaryExpenses = []) => {
    if (!settlement || !exp) return false;
    if (settlement.linked_expense_id && String(settlement.linked_expense_id) === String(exp.id)) return true;
    if (settlement.expenseId && String(settlement.expenseId) === String(exp.id)) return true;
    if (settlement.relatedExpenseId && String(settlement.relatedExpenseId) === String(exp.id)) return true;
    if (settlement.linkedExpenseId && String(settlement.linkedExpenseId) === String(exp.id)) return true;
    if (settlement.title && exp.title) {
        const sTitle = settlement.title.toLowerCase().trim();
        const expTitle = exp.title.toLowerCase().trim();
        const titleMatch = sTitle.match(/^settlement\s+for\s+(.*?):\s*/);
        if (titleMatch && titleMatch[1]) {
            const extracted = titleMatch[1].trim().toLowerCase();
            if (extracted === expTitle || expTitle.includes(extracted) || extracted.includes(expTitle)) {
                return true;
            }
        }
        if (expTitle && (sTitle.includes(`for ${expTitle}:`) || sTitle.includes(`for ${expTitle}`) || sTitle.includes(expTitle))) {
            return true;
        }
    }
    // Fallback 1: If only 1 primary expense exists in the ticket, link settlement to it
    if (allPrimaryExpenses && allPrimaryExpenses.length === 1 && String(allPrimaryExpenses[0].id) === String(exp.id)) {
        return true;
    }

    // Fallback 2: If settlement has no explicit expense in title or IDs, link to the matching debt session
    if (allPrimaryExpenses && allPrimaryExpenses.length > 1) {
        const sTitle = (settlement.title || '').toLowerCase().trim();
        // If settlement mentions another primary expense in title, do not link to this one
        const mentionsOther = allPrimaryExpenses.some(otherExp => {
            if (String(otherExp.id) === String(exp.id)) return false;
            const oTitle = (otherExp.title || '').toLowerCase().trim();
            return oTitle && (sTitle.includes(`for ${oTitle}:`) || sTitle.includes(`for ${oTitle}`));
        });
        if (!mentionsOther) {
            let recipient = null;
            if (settlement.shares && typeof settlement.shares === 'object') {
                recipient = Object.keys(settlement.shares).find(k => k !== settlement.paidBy && (parseFloat(settlement.shares[k]) || 0) > 0);
            }
            if (!recipient && settlement.title) {
                const match = settlement.title.match(/paid\s+(.+)$/i);
                if (match && match[1]) recipient = match[1].trim();
            }

            if (recipient && exp.paidBy === recipient) {
                const eligibleForRecipient = allPrimaryExpenses.filter(pe => pe.paidBy === recipient);
                if (eligibleForRecipient.length === 1) return true;
                const expAmt = parseFloat(exp.amount) || 0;
                const sAmt = parseFloat(settlement.amount) || 0;
                if (Math.abs(sAmt - (expAmt / 2)) < 0.01 || Math.abs(sAmt - expAmt) < 0.01) return true;
            }
        }
    }
    return false;
};

// Calculate session-specific balances and simplified debts for an individual primary expense
export const calculateSessionBalances = (expense, linkedSettlements = [], participants = []) => {
    if (!expense) return { members: {}, debts: [] };

    const balances = {};
    const baseParticipants = (participants && participants.length > 0)
        ? participants.map(p => getParticipantName(p))
        : (expense.shares ? Object.keys(expense.shares) : [expense.paidBy]);

    if (expense.paidBy && !baseParticipants.includes(expense.paidBy)) {
        baseParticipants.push(expense.paidBy);
    }

    baseParticipants.forEach(p => {
        balances[p] = 0;
    });

    const resolveCanonicalName = (nameOrEmail) => {
        if (!nameOrEmail) return null;
        const clean = String(nameOrEmail).trim().toLowerCase();
        if (balances[nameOrEmail] !== undefined) return nameOrEmail;
        for (const p of participants) {
            const pName = getParticipantName(p);
            if (pName && pName.toLowerCase() === clean) return pName;
            const pEmail = getParticipantEmail(p);
            if (pEmail && (pEmail.toLowerCase() === clean || pEmail.split('@')[0].toLowerCase() === clean)) {
                return pName;
            }
        }
        for (const bp of baseParticipants) {
            if (bp && bp.toLowerCase() === clean) return bp;
        }
        return nameOrEmail;
    };

    const payer = expense.paidBy;
    const totalAmt = parseFloat(expense.amount) || 0;
    const payerKey = resolveCanonicalName(payer) || payer;

    // Credit the payer
    if (balances[payerKey] !== undefined) {
        balances[payerKey] += totalAmt;
    } else {
        balances[payerKey] = totalAmt;
    }

    // Debit each member's share
    if (expense.shares && Object.keys(expense.shares).length > 0) {
        Object.keys(expense.shares).forEach(member => {
            const share = parseFloat(expense.shares[member]) || 0;
            const memberKey = resolveCanonicalName(member) || member;
            if (balances[memberKey] !== undefined) {
                balances[memberKey] -= share;
            } else {
                balances[memberKey] = -share;
            }
        });
    } else {
        const count = baseParticipants.length > 0 ? baseParticipants.length : 1;
        const equalShare = totalAmt / count;
        baseParticipants.forEach(p => {
            balances[p] = (balances[p] || 0) - equalShare;
        });
    }

    // Apply linked settlements
    (linkedSettlements || []).forEach(s => {
        const sAmt = parseFloat(s.amount) || 0;
        const sPayer = s.paidBy;
        const sPayerKey = resolveCanonicalName(sPayer) || sPayer;

        // Credit settlement payer
        if (balances[sPayerKey] !== undefined) {
            balances[sPayerKey] += sAmt;
        } else {
            balances[sPayerKey] = sAmt;
        }

        // Debit settlement recipient (creditor receiving reimbursement)
        let recipient = null;
        if (s.shares && Object.keys(s.shares).length > 0) {
            recipient = Object.keys(s.shares).find(k => k !== sPayer && (parseFloat(s.shares[k]) || 0) > 0);
        }
        if (!recipient) {
            recipient = expense.paidBy;
        }
        const recipientKey = resolveCanonicalName(recipient) || recipient;
        if (recipientKey) {
            balances[recipientKey] = (balances[recipientKey] || 0) - sAmt;
        }
    });

    // Simplify debts for this session
    const tempBalances = { ...balances };
    const debts = [];
    const allMembers = Object.keys(tempBalances);

    while (true) {
        let debtor = null;
        let creditor = null;
        let maxDebit = 0;
        let maxCredit = 0;

        allMembers.forEach(p => {
            const bal = tempBalances[p];
            if (bal < -0.01 && bal < maxDebit) {
                maxDebit = bal;
                debtor = p;
            }
            if (bal > 0.01 && bal > maxCredit) {
                maxCredit = bal;
                creditor = p;
            }
        });

        if (!debtor || !creditor) break;

        const amtToSettle = Math.min(-maxDebit, maxCredit);
        tempBalances[debtor] += amtToSettle;
        tempBalances[creditor] -= amtToSettle;

        debts.push({
            from: debtor,
            to: creditor,
            amount: Math.round(amtToSettle * 100) / 100,
            expenseId: expense.id,
            expenseTitle: expense.title
        });
    }

    return {
        members: balances,
        debts: debts
    };
};

const BusinessSplitCollect = () => {
    const { currency } = useCurrency();
    const { user } = useAuth();

    // ── State Management ───────────────────────────────────────────────────
    const [splits, setSplits] = useState([]);
    const [loading, setLoading] = useState(true);

    const [pinnedSplitIds, setPinnedSplitIds] = useState(() => {
        const saved = localStorage.getItem('cliks_pinned_splits');
        return saved ? JSON.parse(saved) : [];
    });
    const [activeMenuId, setActiveMenuId] = useState(null);

    useEffect(() => {
        const handleGlobalClick = () => setActiveMenuId(null);
        window.addEventListener('click', handleGlobalClick);
        return () => window.removeEventListener('click', handleGlobalClick);
    }, []);

    const [selectedSplitId, setSelectedSplitId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [detailSearchQuery, setDetailSearchQuery] = useState('');
    const [showDetailSearch, setShowDetailSearch] = useState(false);
    const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);
    const [editingGroupId, setEditingGroupId] = useState(null);
    const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
    const [editingExpenseId, setEditingExpenseId] = useState(null);
    const [previewAttachment, setPreviewAttachment] = useState(null);
    const [expandedExpenseIds, setExpandedExpenseIds] = useState([]);
    const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);

    const toggleExpenseExpand = (expenseId) => {
        setExpandedExpenseIds(prev =>
            prev.includes(expenseId) ? prev.filter(id => id !== expenseId) : [...prev, expenseId]
        );
    };

    // Custom Pay Modal State
    const [isCustomPayModalOpen, setIsCustomPayModalOpen] = useState(false);
    const [customPayDebt, setCustomPayDebt] = useState(null);
    const [customPayExpenseId, setCustomPayExpenseId] = useState('');
    const [customPayAmount, setCustomPayAmount] = useState('');
    
    // Direct Member Invite Modal State (From details view)
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [inviteMemberEmail, setInviteMemberEmail] = useState('');
    const [inviteMemberName, setInviteMemberName] = useState('');
    const [inviteMemberRole, setInviteMemberRole] = useState('viewer'); // 'viewer' | 'editor'
    const [includeInPastExpenses, setIncludeInPastExpenses] = useState(false);
    const [inviteError, setInviteError] = useState('');
    const [inviteSuccessToast, setInviteSuccessToast] = useState('');

    const getInitialParticipants = () => [
        {
            name: user?.name || user?.username || (user?.email ? user.email.split('@')[0] : 'Admin'),
            email: (user?.email || 'admin@bnxmail.com'),
            role: 'admin',
            status: 'accepted',
            isAdmin: true
        }
    ];

    // Group Form State
    const [groupForm, setGroupForm] = useState({
        title: '',
        currency: (() => {
            try {
                return JSON.parse(localStorage.getItem('cliks_currency') || '{}')?.code || 'INR';
            } catch {
                return 'INR';
            }
        })(),
        description: '',
        participants: [
            {
                name: user?.name || user?.username || (user?.email ? user.email.split('@')[0] : 'Admin'),
                email: user?.email || 'admin@bnxmail.com',
                role: 'admin',
                status: 'accepted',
                isAdmin: true
            }
        ]
    });
    const [newParticipantName, setNewParticipantName] = useState('');
    const [newParticipantEmail, setNewParticipantEmail] = useState('');
    const [newParticipantRole, setNewParticipantRole] = useState('editor'); // 'admin' | 'editor' | 'viewer'
    const [emailError, setEmailError] = useState('');

    // Sync admin email in form when user loads
    useEffect(() => {
        if (user?.email) {
            setGroupForm(prev => ({
                ...prev,
                participants: prev.participants.map(p => {
                    if (isParticipantAdmin(p)) {
                        return { ...p, email: user.email, name: user.name || user.username || user.email.split('@')[0] };
                    }
                    return p;
                })
            }));
        }
    }, [user?.email, user?.name, user?.username]);

    // Expense Form State
    const [expenseForm, setExpenseForm] = useState({
        title: '',
        amount: '',
        paidBy: 'You',
        date: new Date().toISOString().split('T')[0],
        attachmentName: '',
        attachmentFile: null,
        attachmentSizeKb: null,
        splitType: 'equal', // equal, custom
        shares: {} // Custom shares per participant
    });

    // Pair / Combine Groups State (per split group)
    const [splitPairs, setSplitPairs] = useState([]);
    const [isPairModalOpen, setIsPairModalOpen] = useState(false);
    const [pairForm, setPairForm] = useState({ name: '', handler: '', members: [] });

    // Active Split Lookup (must be declared before any hooks referencing activeSplit)
    const activeSplit = splits.find(s => s.id === selectedSplitId);

    React.useEffect(() => {
        if (!activeSplit?.id) {
            setSplitPairs([]);
            return;
        }
        if (Array.isArray(activeSplit.pairs)) {
            setSplitPairs(activeSplit.pairs);
            return;
        }
        try {
            const raw = localStorage.getItem(`cliks_split_pairs_${activeSplit.id}`);
            const parsed = raw ? JSON.parse(raw) : [];
            setSplitPairs(Array.isArray(parsed) ? parsed : []);
        } catch {
            setSplitPairs([]);
        }
    }, [activeSplit?.id, activeSplit?.pairs]);

    const saveSplitPairs = async (nextPairs) => {
        setSplitPairs(nextPairs);
        if (activeSplit?.id) {
            setSplits(prev => prev.map(s => String(s.id) === String(activeSplit.id) ? { ...s, pairs: nextPairs } : s));
            try {
                localStorage.setItem(`cliks_split_pairs_${activeSplit.id}`, JSON.stringify(nextPairs));
            } catch {}
            try {
                await splitExpenseService.updatePairs(activeSplit.id, nextPairs);
            } catch (err) {
                console.warn('Failed to sync split pairs to backend:', err?.message || err);
            }
        }
    };

    const handleSavePair = (e) => {
        e.preventDefault();
        if (pairForm.members.length < 2) {
            alert('Please select at least 2 people to pair / combine.');
            return;
        }
        const resolvedHandler = pairForm.handler && pairForm.members.includes(pairForm.handler)
            ? pairForm.handler
            : pairForm.members[0];
        const newPair = {
            id: `pair-${Date.now()}`,
            name: (pairForm.name || '').trim() || `${resolvedHandler}'s Pair (${pairForm.members.length})`,
            handler: resolvedHandler,
            members: pairForm.members
        };
        saveSplitPairs([...splitPairs, newPair]);
        setIsPairModalOpen(false);
        setPairForm({ name: '', handler: '', members: [] });
    };

    const handleRemovePair = (pairId) => {
        saveSplitPairs(splitPairs.filter(p => p.id !== pairId));
    };

    // Fetch splits from backend on mount
    useEffect(() => {
        const loadSplits = async () => {
            try {
                setLoading(true);
                const data = await splitExpenseService.getSplits();
                if (data && data.length > 0) {
                    setSplits(data);
                } else {
                    setSplits([]);
                }
            } catch (err) {
                console.error("Error loading split data from backend:", err);
                const saved = localStorage.getItem('cliks_splits_data');
                setSplits(saved ? JSON.parse(saved) : []);
            } finally {
                setLoading(false);
            }
        };
        loadSplits();
    }, []);

    // Current User Membership & Role Resolution in activeSplit
    const currentUserEmail = (user?.email || '').toLowerCase();
    const currentUserName = (user?.name || user?.username || '').toLowerCase();

    // Helper to test if a participant or name represents the currently logged in user
    const isMe = React.useCallback((pOrName) => {
        if (!pOrName) return false;
        const myEmail = (user?.email || '').toLowerCase();
        const myName = (user?.name || user?.username || '').toLowerCase();

        if (typeof pOrName === 'string') {
            const lower = pOrName.toLowerCase().trim();
            if (lower === 'you') return true;
            if (myEmail && (lower === myEmail || lower === myEmail.split('@')[0])) return true;
            if (myName && lower === myName) return true;
            return false;
        }

        const pEmail = getParticipantEmail(pOrName).toLowerCase();
        const pName = getParticipantName(pOrName).toLowerCase();

        if (myEmail && pEmail && pEmail === myEmail) return true;
        if (myName && pName && pName === myName) return true;
        if (myEmail && pName && pName === myEmail.split('@')[0]) return true;
        if (myName && pEmail && pEmail === `${myName}@bnxmail.com`) return true;

        return false;
    }, [user?.email, user?.name, user?.username]);

    // Format display name: ALWAYS shows "You" for the currently logged in user, and their actual name for others
    const formatDisplayName = React.useCallback((pOrName, splitContext = activeSplit) => {
        if (!pOrName) return '';
        if (isMe(pOrName)) {
            return 'You';
        }
        let rawName = typeof pOrName === 'string' ? pOrName : getParticipantName(pOrName);
        let rawEmail = typeof pOrName === 'string' ? '' : getParticipantEmail(pOrName);

        if (rawName.toLowerCase() === 'you') {
            if (rawEmail) return rawEmail.split('@')[0];
            if (splitContext?.creator_name) return splitContext.creator_name;
            return 'Admin';
        }
        return rawName;
    }, [isMe, activeSplit]);

    const currentMember = React.useMemo(() => {
        if (!activeSplit || !activeSplit.participants) return null;
        return activeSplit.participants.find(p => isMe(p));
    }, [activeSplit, isMe]);

    const isSplitAdmin = React.useMemo(() => {
        if (!activeSplit) return false;
        if (activeSplit.user_id && user?.id && String(activeSplit.user_id) === String(user.id)) return true;
        if (currentMember) return isParticipantAdmin(currentMember);
        return true; // Default to admin for creator
    }, [activeSplit, user, currentMember]);

    const currentUserRole = React.useMemo(() => {
        if (isSplitAdmin) return 'admin';
        if (!currentMember) return 'viewer';
        return getParticipantRole(currentMember);
    }, [isSplitAdmin, currentMember]);

    const currentUserStatus = React.useMemo(() => {
        if (isSplitAdmin) return 'accepted';
        if (!currentMember) return 'accepted';
        return getParticipantStatus(currentMember);
    }, [isSplitAdmin, currentMember]);

    const canRecordExpense = isSplitAdmin || (currentUserRole === 'editor' && currentUserStatus === 'accepted');

    // Filtered Splits List
    const filteredSplits = splits.filter(s =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.description || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Currency Symbols Helper
    const getCurrencySymbol = (code) => {
        switch (code) {
            case 'USD': return '$';
            case 'EUR': return '€';
            case 'GBP': return '£';
            case 'INR': return '₹';
            default: return code === currency.code ? currency.symbol : '₹';
        }
    };

    // ── Group Actions ──────────────────────────────────────────────────────
    const handleCreateGroup = async (e) => {
        e.preventDefault();
        if (!groupForm.title.trim()) return alert('Please enter a group title.');
        if (groupForm.participants.length < 2) return alert('Please add at least one member with @bnxmail.com email.');

        if (editingGroupId) {
            const updatedData = {
                title: groupForm.title,
                currency: groupForm.currency,
                currencySymbol: getCurrencySymbol(groupForm.currency),
                description: groupForm.description,
                participants: [...groupForm.participants],
            };

            try {
                const updated = await splitExpenseService.updateSplit(editingGroupId, updatedData);
                setSplits(splits.map(s => s.id === editingGroupId ? { ...s, ...updated, expenses: s.expenses } : s));
            } catch (err) {
                console.error("Error updating group on backend:", err);
                setSplits(splits.map(s => s.id === editingGroupId ? { ...s, ...updatedData } : s));
            }

            setIsCreateGroupModalOpen(false);
            setEditingGroupId(null);
            setGroupForm({ title: '', currency: 'INR', description: '', participants: getInitialParticipants() });
            setNewParticipantName('');
            setNewParticipantEmail('');
            setNewParticipantRole('editor');
            setEmailError('');
            return;
        }

        const tempId = 'split-' + Date.now();
        const newGroup = {
            id: tempId,
            title: groupForm.title,
            currency: groupForm.currency,
            currencySymbol: getCurrencySymbol(groupForm.currency),
            description: groupForm.description,
            participants: [...groupForm.participants],
            created_at: new Date().toISOString(),
            expenses: []
        };

        try {
            const created = await splitExpenseService.createSplit(newGroup);
            created.expenses = [];
            setSplits([created, ...splits]);
            setSelectedSplitId(created.id);
            setInviteSuccessToast(`Split ticket created and invitation requests sent!`);
            setTimeout(() => setInviteSuccessToast(''), 4500);
        } catch (err) {
            console.error("Error creating group on backend:", err);
            setSplits([newGroup, ...splits]);
            setSelectedSplitId(tempId);
        }

        setIsCreateGroupModalOpen(false);
        setEditingGroupId(null);
        setGroupForm({ title: '', currency: 'INR', description: '', participants: getInitialParticipants() });
        setNewParticipantName('');
        setNewParticipantEmail('');
        setNewParticipantRole('editor');
        setEmailError('');
    };

    const addParticipantToForm = () => {
        const trimmedEmail = newParticipantEmail.trim();
        const trimmedName = newParticipantName.trim();

        if (!trimmedEmail) {
            setEmailError('Member email ending with @bnxmail.com is required.');
            return;
        }

        if (!BNX_EMAIL_REGEX.test(trimmedEmail)) {
            setEmailError('Only official @bnxmail.com email addresses are allowed.');
            return;
        }
        setEmailError('');

        const cleanEmail = trimmedEmail.toLowerCase();
        const memberName = trimmedName || cleanEmail.split('@')[0];

        // Check if duplicate email
        const exists = groupForm.participants.some(p => {
            const pEmail = getParticipantEmail(p).toLowerCase();
            return pEmail && pEmail === cleanEmail;
        });

        if (exists) {
            setEmailError('This member has already been added to the split!');
            return;
        }

        const isNewAdmin = newParticipantRole === 'admin';
        const newMember = {
            name: memberName,
            email: cleanEmail,
            role: isNewAdmin ? 'admin' : newParticipantRole, // 'admin' | 'editor' | 'viewer'
            status: 'pending',        // Request sent, pending member acceptance
            isAdmin: isNewAdmin
        };

        setGroupForm(prev => ({
            ...prev,
            participants: [...prev.participants, newMember]
        }));
        setNewParticipantName('');
        setNewParticipantEmail('');
        setNewParticipantRole('editor');
    };

    const toggleParticipantRoleInForm = (index) => {
        setGroupForm(prev => ({
            ...prev,
            participants: prev.participants.map((p, i) => {
                if (i === index) {
                    const pName = getParticipantName(p).toLowerCase();
                    if (pName === 'you' || i === 0) return p; // Primary creator stays Admin
                    const isAdm = isParticipantAdmin(p);
                    const curRole = p.role || (isAdm ? 'admin' : 'viewer');
                    let nextRole = 'editor';
                    let nextIsAdmin = false;
                    if (isAdm || curRole === 'admin') {
                        nextRole = 'viewer';
                        nextIsAdmin = false;
                    } else if (curRole === 'viewer') {
                        nextRole = 'editor';
                        nextIsAdmin = false;
                    } else {
                        nextRole = 'admin';
                        nextIsAdmin = true;
                    }
                    return typeof p === 'object' 
                        ? { ...p, role: nextRole, isAdmin: nextIsAdmin } 
                        : { name: p, email: '', role: nextRole, status: 'pending', isAdmin: nextIsAdmin };
                }
                return p;
            })
        }));
    };

    const removeParticipantFromForm = (index) => {
        setGroupForm(prev => ({
            ...prev,
            participants: prev.participants.filter((p, i) => {
                const pName = getParticipantName(p).toLowerCase();
                if (i === 0 || pName === 'you') return true; // Primary creator cannot be removed
                return i !== index;
            })
        }));
    };

    // Respond to invitation (Accept / Reject / Decline)
    const handleRespondInvite = async (splitId, status) => {
        try {
            const targetEmail = currentUserEmail || 'user@bnxmail.com';
            const finalStatus = (status === 'rejected' || status === 'declined') ? 'declined' : 'accepted';
            await splitExpenseService.respondInvite(splitId, { status: finalStatus, email: targetEmail });
            setSplits(prev => prev.map(s => {
                if (s.id === splitId) {
                    return {
                        ...s,
                        participants: s.participants.map(p => {
                            const pEmail = getParticipantEmail(p).toLowerCase();
                            const pName = getParticipantName(p).toLowerCase();
                            if ((pEmail && pEmail === targetEmail) || (currentUserName && (pName === currentUserName || pEmail === `${currentUserName}@bnxmail.com`))) {
                                return typeof p === 'object' ? { ...p, status: finalStatus } : { name: p, email: targetEmail, status: finalStatus, role: 'viewer' };
                            }
                            return p;
                        })
                    };
                }
                return s;
            }));
            if (finalStatus === 'accepted') {
                setInviteSuccessToast('🎉 You have successfully joined this split!');
            } else {
                setInviteSuccessToast('You declined the invitation.');
            }
            setTimeout(() => setInviteSuccessToast(''), 4000);
        } catch (err) {
            console.error('Failed to respond to invite:', err);
        }
    };

    // Admin updates a member's role (view vs edit vs admin)
    const handleUpdateMemberRole = async (memberEmail, newRole, makeAdmin = null) => {
        try {
            const isAdmin = makeAdmin !== null ? makeAdmin : (newRole === 'admin');
            const targetRole = newRole === 'admin' ? 'admin' : newRole;
            await splitExpenseService.updateMemberRole(selectedSplitId, { email: memberEmail, role: targetRole, isAdmin });
            setSplits(prev => prev.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        participants: s.participants.map(p => {
                            if (getParticipantEmail(p).toLowerCase() === memberEmail.toLowerCase()) {
                                const updatedIsAdmin = isAdmin !== null ? isAdmin : (targetRole === 'admin');
                                return typeof p === 'object' 
                                    ? { ...p, role: targetRole, isAdmin: updatedIsAdmin } 
                                    : { name: p, email: memberEmail, role: targetRole, status: 'accepted', isAdmin: updatedIsAdmin };
                            }
                            return p;
                        })
                    };
                }
                return s;
            }));
            const roleLabel = targetRole === 'admin' ? '👑 Admin (Full Access)' : (targetRole === 'editor' ? '✏️ Edit Access' : '👁️ View Only');
            setInviteSuccessToast(`Updated permission for ${memberEmail} to ${roleLabel}`);
            setTimeout(() => setInviteSuccessToast(''), 4000);
        } catch (err) {
            console.error('Failed to update member role:', err);
            alert(err?.response?.data?.message || 'Failed to update member role.');
        }
    };

    // Admin invites an additional member from split details
    const handleInviteNewMember = async (e) => {
        e.preventDefault();
        const cleanEmail = inviteMemberEmail.trim();
        if (!cleanEmail) {
            setInviteError('Member email is required.');
            return;
        }
        if (!BNX_EMAIL_REGEX.test(cleanEmail)) {
            setInviteError('Only official @bnxmail.com domain emails are allowed.');
            return;
        }

        try {
            const isTargetAdmin = inviteMemberRole === 'admin';
            const res = await splitExpenseService.inviteMember(selectedSplitId, {
                email: cleanEmail,
                name: inviteMemberName.trim(),
                role: isTargetAdmin ? 'admin' : inviteMemberRole,
                isAdmin: isTargetAdmin,
                includeInPastExpenses
            });
            setSplits(prev => prev.map(s => s.id === selectedSplitId ? { ...s, ...res } : s));
            setIsInviteModalOpen(false);
            setInviteMemberEmail('');
            setInviteMemberName('');
            setInviteMemberRole('editor');
            setIncludeInPastExpenses(false);
            setInviteError('');
            setInviteSuccessToast(`Invitation request sent to ${cleanEmail}`);
            setTimeout(() => setInviteSuccessToast(''), 4500);
        } catch (err) {
            console.error('Failed to invite member:', err);
            setInviteError(err.response?.data?.message || err.message || 'Failed to send invitation');
        }
    };

    // Admin simulates acceptance on behalf of invited member
    const handleAcceptOnBehalf = async (memberEmail) => {
        try {
            await splitExpenseService.respondInvite(selectedSplitId, { status: 'accepted', email: memberEmail });
            setSplits(prev => prev.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        participants: s.participants.map(p => {
                            if (getParticipantEmail(p).toLowerCase() === memberEmail.toLowerCase()) {
                                return typeof p === 'object' ? { ...p, status: 'accepted' } : { name: p, email: memberEmail, status: 'accepted', role: 'editor' };
                            }
                            return p;
                        })
                    };
                }
                return s;
            }));
            setInviteSuccessToast(`Member ${memberEmail} marked as Joined`);
            setTimeout(() => setInviteSuccessToast(''), 4000);
        } catch (err) {
            console.error('Error accepting on behalf:', err);
        }
    };

    const handleResendInvite = (memberEmail) => {
        setInviteSuccessToast(`Invitation request resent to ${memberEmail}`);
        setTimeout(() => setInviteSuccessToast(''), 4000);
    };

    const handleRemoveMemberFromSplit = async (memberIdentifier) => {
        if (!window.confirm('Remove this member from the split?')) return;
        try {
            await splitExpenseService.deleteParticipant(selectedSplitId, memberIdentifier);
            setSplits(prev => prev.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        participants: s.participants.filter(p => {
                            const pEmail = getParticipantEmail(p).toLowerCase();
                            const pName = getParticipantName(p).toLowerCase();
                            const target = memberIdentifier.toLowerCase();
                            return pEmail !== target && pName !== target;
                        })
                    };
                }
                return s;
            }));
            setInviteSuccessToast(`Member removed`);
            setTimeout(() => setInviteSuccessToast(''), 3000);
        } catch (err) {
            console.error('Failed to remove member:', err);
        }
    };

    const handleDeleteGroup = async (groupId) => {
        if (await window.confirm('Are you sure you want to delete this split group? All logged expenses will be lost.')) {
            try {
                await splitExpenseService.deleteSplit(groupId);
            } catch (err) {
                console.error("Error deleting group from backend:", err);
            }
            setSplits(splits.filter(s => s.id !== groupId));
            setSelectedSplitId(null);
        }
    };

    // ── Expense Actions ────────────────────────────────────────────────────
    const openAddExpenseModal = () => {
        if (!activeSplit) return;
        if (!canRecordExpense) {
            alert("You have View-Only access to this split. Only the Split Admin or members with Edit Access can record expenses.");
            return;
        }
        setEditingExpenseId(null);
        // Initialize shares
        const initialShares = {};
        activeSplit.participants.forEach(p => {
            initialShares[getParticipantName(p)] = '';
        });
        const myP = activeSplit.participants.find(p => isMe(p));
        const defaultPaidBy = myP ? getParticipantName(myP) : (user?.name || user?.username || 'You');
        setExpenseForm({
            title: '',
            amount: '',
            paidBy: defaultPaidBy,
            date: new Date().toISOString().split('T')[0],
            attachmentName: '',
            attachmentFile: null,
            attachmentSizeKb: null,
            splitType: 'equal',
            shares: initialShares
        });
        setIsAddExpenseModalOpen(true);
    };

    const openEditExpenseModal = (expense) => {
        if (!activeSplit) return;
        if (!canRecordExpense) {
            alert("You have View-Only access to this split. Only the Split Admin or members with Edit Access can edit expenses.");
            return;
        }
        setEditingExpenseId(expense.id);
        
        // Initialize shares
        const initialShares = {};
        activeSplit.participants.forEach(p => {
            const pName = getParticipantName(p);
            initialShares[pName] = expense.shares && expense.shares[pName] !== undefined ? expense.shares[pName].toString() : '';
        });

        setExpenseForm({
            title: expense.title,
            amount: expense.amount.toString(),
            paidBy: expense.paidBy,
            date: expense.date,
            attachmentName: expense.documentName || (expense.attachment ? expense.attachment.split('/').pop().replace(/^\d+_/, '') : '') || expense.attachment || '',
            attachmentFile: null,
            attachmentSizeKb: null,
            splitType: expense.splitType || 'equal',
            shares: initialShares
        });
        setIsAddExpenseModalOpen(true);
    };

    const closeExpenseModal = () => {
        setIsAddExpenseModalOpen(false);
        setEditingExpenseId(null);
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
        const isValidType = validTypes.includes(file.type) || /\.(png|jpe?g|webp|pdf)$/i.test(file.name);
        if (!isValidType) {
            alert('Please select a valid image (PNG, JPG, WEBP) or PDF file.');
            return;
        }

        if (file.size > 20 * 1024 * 1024) {
            alert('File size exceeds the 20MB limit.');
            return;
        }

        const sizeKb = (file.size / 1024).toFixed(1);
        setExpenseForm(prev => ({
            ...prev,
            attachmentName: file.name,
            attachmentFile: file,
            attachmentSizeKb: sizeKb
        }));
    };

    const handleRemoveFile = () => {
        setExpenseForm(prev => ({
            ...prev,
            attachmentName: '',
            attachmentFile: null,
            attachmentSizeKb: null
        }));
        const inputEl = document.getElementById('expense-attachment-input');
        if (inputEl) inputEl.value = '';
    };

    const handleAmountChange = (e) => {
        let val = e.target.value;

        // Remove non-numeric characters except single decimal point
        val = val.replace(/[^0-9.]/g, '');

        const parts = val.split('.');
        if (parts.length > 2) {
            val = parts[0] + '.' + parts.slice(1).join('');
        }

        // Enforce max 12 digits on integer part
        let integerPart = parts[0] || '';
        if (integerPart.length > 12) {
            integerPart = integerPart.slice(0, 12);
        }

        // Cap decimals to 2 places
        let decimalPart = parts[1] !== undefined ? '.' + parts[1].slice(0, 2) : '';

        const cleanAmount = integerPart + decimalPart;

        setExpenseForm((prev) => ({
            ...prev,
            amount: cleanAmount
        }));
    };

    const handleAddExpense = async (e) => {
        e.preventDefault();
        if (!canRecordExpense) {
            return alert("You have View-Only access to this split. Only the Split Admin or members with Edit Access can record expenses.");
        }
        if (!expenseForm.title.trim()) return alert('Please enter expense title.');
        if (expenseForm.date) {
            const yr = parseInt(String(expenseForm.date).split('-')[0], 10);
            if (!isNaN(yr) && (yr < 1900 || yr > 2100)) {
                return alert('Please choose a valid expense date between year 1900 and 2100.');
            }
        }
        const amount = parseFloat(expenseForm.amount);
        if (isNaN(amount) || amount <= 0) return alert('Please enter a valid amount.');

        let finalShares = {};
        if (expenseForm.splitType === 'equal') {
            const equalShare = amount / activeSplit.participants.length;
            activeSplit.participants.forEach(p => {
                finalShares[getParticipantName(p)] = Math.round(equalShare * 100) / 100;
            });
        } else {
            // Validate custom shares sum matches total amount
            let sum = 0;
            let hasNegativeOrInvalid = false;
            activeSplit.participants.forEach(p => {
                const pName = getParticipantName(p);
                const pEmail = getParticipantEmail(p);
                const rawVal = expenseForm.shares?.[pName] !== undefined ? expenseForm.shares[pName] : (pEmail ? expenseForm.shares?.[pEmail] : undefined);
                const share = parseFloat(rawVal);
                if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '' || isNaN(share) || share < 0) {
                    hasNegativeOrInvalid = true;
                }
                finalShares[pName] = share || 0;
                if (pEmail) finalShares[pEmail] = share || 0;
                sum += (share || 0);
            });

            if (hasNegativeOrInvalid) {
                alert('Participant allocations cannot be negative or non-numeric.');
                return;
            }
            
            if (Math.abs(sum - amount) > 0.1) {
                alert(`The sum of custom shares (${activeSplit.currencySymbol}${sum.toFixed(2)}) must exactly match the total expense amount (${activeSplit.currencySymbol}${amount.toFixed(2)})!`);
                return;
            }
        }

        let uploadedAttachment = expenseForm.attachmentName || null;
        let uploadedDocUrl = '';
        let uploadedDocName = expenseForm.attachmentName || '';

        if (expenseForm.attachmentFile) {
            try {
                const formData = new FormData();
                formData.append('file', expenseForm.attachmentFile);
                const uploadRes = await splitExpenseService.uploadAttachment(formData);
                uploadedDocUrl = uploadRes?.url || (uploadRes?.data && uploadRes.data.url) || '';
                uploadedDocName = uploadRes?.filename || (uploadRes?.data && uploadRes.data.filename) || expenseForm.attachmentName;
                uploadedAttachment = uploadedDocUrl || uploadedDocName || expenseForm.attachmentName;
            } catch (err) {
                console.error("Failed to upload document:", err);
                alert("Attachment upload failed: " + (err.response?.data?.message || err.message || "Unknown error"));
                return;
            }
        } else if (expenseForm.attachmentName) {
            uploadedDocName = expenseForm.attachmentName;
            uploadedDocUrl = expenseForm.attachmentName.startsWith('/') ? expenseForm.attachmentName : `/uploads/${expenseForm.attachmentName}`;
            uploadedAttachment = uploadedDocUrl;
        }

        if (editingExpenseId) {
            const updatedExpense = {
                id: editingExpenseId,
                title: expenseForm.title,
                amount: amount,
                paidBy: expenseForm.paidBy,
                date: expenseForm.date,
                attachment: uploadedAttachment,
                documentName: uploadedDocName,
                documentUrl: uploadedDocUrl,
                splitType: expenseForm.splitType,
                shares: finalShares
            };

            try {
                const res = await splitExpenseService.updateExpense(selectedSplitId, editingExpenseId, updatedExpense);
                const updatedSplits = splits.map(s => {
                    if (s.id === selectedSplitId) {
                        return {
                            ...s,
                            expenses: s.expenses.map(e => e.id === editingExpenseId ? res : e)
                        };
                    }
                    return s;
                });
                setSplits(updatedSplits);
            } catch (err) {
                console.error("Error updating expense on backend:", err);
                // Fallback to local state update
                const updatedSplits = splits.map(s => {
                    if (s.id === selectedSplitId) {
                        return {
                            ...s,
                            expenses: s.expenses.map(e => e.id === editingExpenseId ? updatedExpense : e)
                        };
                    }
                    return s;
                });
                setSplits(updatedSplits);
            }
            closeExpenseModal();
            return;
        }

        const newExpense = {
            id: 'exp-' + Date.now(),
            title: expenseForm.title,
            amount: amount,
            paidBy: expenseForm.paidBy,
            date: expenseForm.date,
            attachment: uploadedAttachment,
            documentName: uploadedDocName,
            documentUrl: uploadedDocUrl,
            splitType: expenseForm.splitType,
            shares: finalShares
        };

        try {
            const createdExpense = await splitExpenseService.addExpense(selectedSplitId, newExpense);
            const updatedSplits = splits.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        expenses: [createdExpense, ...s.expenses]
                    };
                }
                return s;
            });
            setSplits(updatedSplits);
        } catch (err) {
            console.error("Error saving expense to backend:", err);
            // Fallback to local state update
            const updatedSplits = splits.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        expenses: [newExpense, ...s.expenses]
                    };
                }
                return s;
            });
            setSplits(updatedSplits);
        }

        closeExpenseModal();
    };

    const handleDeleteExpense = async (expenseId) => {
        if (await window.confirm('Delete this expense?')) {
            try {
                await splitExpenseService.deleteExpense(selectedSplitId, expenseId);
            } catch (err) {
                console.error("Error deleting expense from backend:", err);
            }
            const updatedSplits = splits.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        expenses: s.expenses.filter(e => e.id !== expenseId)
                    };
                }
                return s;
            });
            setSplits(updatedSplits);
            try {
                localStorage.setItem('cliks_splits_data', JSON.stringify(updatedSplits));
            } catch {}
        }
    };

    // ── Debts & Balances Calculations ──────────────────────────────────────
    const calculatedBalances = React.useMemo(() => {
        if (!activeSplit) return { members: {}, debts: [], totalSpent: 0 };

        const balances = {};
        const participants = activeSplit.participants || [];
        participants.forEach(p => {
            balances[getParticipantName(p)] = 0;
        });

        // Exclude settlement transactions when calculating total group outlay:
        // Debt settlements are internal balance transfers, not new group expenses.
        const totalGroupOutlay = calculateGroupOutlay(activeSplit.expenses);
        const totalSpent = totalGroupOutlay;

        const allExpenses = activeSplit.expenses || [];
        const allPrimaries = allExpenses.filter(item => isPrimaryExpense(item));
        const allSettlements = allExpenses.filter(item => !isPrimaryExpense(item));

        const findCanonicalKey = (identifier) => {
            if (!identifier) return null;
            const clean = String(identifier).trim().toLowerCase();
            if (balances[identifier] !== undefined) return identifier;
            for (const p of participants) {
                const pName = getParticipantName(p);
                if (pName && pName.toLowerCase() === clean) return pName;
                const pEmail = getParticipantEmail(p);
                if (pEmail && (pEmail.toLowerCase() === clean || pEmail.split('@')[0].toLowerCase() === clean)) {
                    return pName;
                }
            }
            if (clean === 'you') {
                const meP = participants.find(p => isMe(p));
                if (meP) return getParticipantName(meP);
            }
            return identifier;
        };

        allExpenses.forEach(exp => {
            const payer = exp.paidBy;
            const amt = parseFloat(exp.amount) || 0;
            const payerKey = findCanonicalKey(payer) || payer;

            if (isPrimaryExpense(exp)) {
                // Primary Expense: Credit the payer
                if (balances[payerKey] !== undefined) {
                    balances[payerKey] += amt;
                } else {
                    balances[payerKey] = amt;
                }

                // Debit everyone who shared
                const hasExplicitShares = exp.shares && typeof exp.shares === 'object' && Object.keys(exp.shares).length > 0;
                if (hasExplicitShares) {
                    Object.keys(exp.shares).forEach(member => {
                        const share = parseFloat(exp.shares[member]) || 0;
                        const memberKey = findCanonicalKey(member) || member;
                        if (balances[memberKey] !== undefined) {
                            balances[memberKey] -= share;
                        } else {
                            balances[memberKey] = -share;
                        }
                    });
                } else {
                    const count = participants.length > 0 ? participants.length : 1;
                    const equalShare = amt / count;
                    participants.forEach(p => {
                        const pName = getParticipantName(p);
                        if (balances[pName] !== undefined) {
                            balances[pName] -= equalShare;
                        } else {
                            balances[pName] = -equalShare;
                        }
                    });
                }
            } else {
                // Settlement / Repayment Transaction
                // Credit the settlement payer
                if (balances[payerKey] !== undefined) {
                    balances[payerKey] += amt;
                } else {
                    balances[payerKey] = amt;
                }

                // Debit the recipient
                let recipient = null;
                if (exp.shares && typeof exp.shares === 'object' && Object.keys(exp.shares).length > 0) {
                    recipient = Object.keys(exp.shares).find(k => k !== payer && (parseFloat(exp.shares[k]) || 0) > 0);
                }
                if (!recipient && exp.title) {
                    const match = exp.title.match(/paid\s+(.+)$/i);
                    if (match && match[1]) {
                        recipient = match[1].trim();
                    }
                }
                if (!recipient && participants.length === 2) {
                    const otherP = participants.find(p => getParticipantName(p) !== payerKey && getParticipantEmail(p) !== payer);
                    if (otherP) recipient = getParticipantName(otherP);
                }

                const recipientKey = findCanonicalKey(recipient) || recipient;
                if (recipientKey) {
                    if (balances[recipientKey] !== undefined) {
                        balances[recipientKey] -= amt;
                    } else {
                        balances[recipientKey] = -amt;
                    }
                }
            }
        });

        // Apply Pair / Combine consolidation:
        // All 2+ members in a combine have their net balances consolidated under 1 handler for external settlement,
        // and inside that combine the members split equally.
        const pairBreakdowns = [];
        if (Array.isArray(splitPairs) && splitPairs.length > 0) {
            splitPairs.forEach(pair => {
                const pairMembers = (pair.members || [])
                    .map(m => findCanonicalKey(m) || m)
                    .filter((m, idx, arr) => m && arr.indexOf(m) === idx);
                if (pairMembers.length < 2) return;
                const handlerKey = findCanonicalKey(pair.handler) || pairMembers[0];
                const combinedNet = pairMembers.reduce((sum, mKey) => sum + (balances[mKey] || 0), 0);
                pairMembers.forEach(mKey => {
                    balances[mKey] = mKey === handlerKey ? combinedNet : 0;
                });
                const equalShare = Math.round((Math.abs(combinedNet) / pairMembers.length) * 100) / 100;
                pairBreakdowns.push({
                    ...pair,
                    handler: handlerKey,
                    members: pairMembers,
                    combinedNet: Math.round(combinedNet * 100) / 100,
                    equalShare
                });
            });
        }

        // Deep copy balances for debt simplification
        const tempBalances = { ...balances };
        const debts = [];

        // Simplify debts algorithm (Splitwise style)
        const memberKeys = Object.keys(tempBalances);
        
        while (true) {
            let debtor = null;
            let creditor = null;
            let maxDebit = 0;
            let maxCredit = 0;

            memberKeys.forEach(p => {
                const bal = tempBalances[p];
                if (bal < -0.01 && bal < maxDebit) {
                    maxDebit = bal;
                    debtor = p;
                }
                if (bal > 0.01 && bal > maxCredit) {
                    maxCredit = bal;
                    creditor = p;
                }
            });

            if (!debtor || !creditor) break;

            const amtToSettle = Math.min(-maxDebit, maxCredit);
            tempBalances[debtor] += amtToSettle;
            tempBalances[creditor] -= amtToSettle;

            // Link debt to matching primary expense session if identifiable
            const matchingSession = allPrimaries.find(pe => {
                const linked = allSettlements.filter(s => isSettlementLinkedToExpense(s, pe, allPrimaries));
                const sess = calculateSessionBalances(pe, linked, participants);
                return sess.debts.some(sd => sd.from === debtor && sd.to === creditor);
            });

            debts.push({
                from: debtor,
                to: creditor,
                amount: Math.round(amtToSettle * 100) / 100,
                expenseId: matchingSession?.id,
                expenseTitle: matchingSession?.title
            });
        }

        return {
            members: balances,
            debts: debts,
            totalSpent: totalSpent,
            pairBreakdowns
        };
    }, [activeSplit, splitPairs]);

    // Handle instant settlement log
    const handleSettleDebt = async (debt) => {
        if (!activeSplit) return;
        if (await window.confirm(`Mark settlement: does ${debt.from} paid ${activeSplit.currencySymbol}${debt.amount.toLocaleString()} to ${debt.to}?`)) {
            const allPrimaries = (activeSplit.expenses || []).filter(item => isPrimaryExpense(item));
            let targetExpense = null;

            if (debt.expenseId) {
                targetExpense = allPrimaries.find(e => String(e.id) === String(debt.expenseId));
            }

            if (!targetExpense) {
                // Find primary expense session where this debt originates
                const candidates = [];
                for (const exp of allPrimaries) {
                    const linked = (activeSplit.expenses || []).filter(item => !isPrimaryExpense(item) && isSettlementLinkedToExpense(item, exp, allPrimaries));
                    const sess = calculateSessionBalances(exp, linked, activeSplit.participants);
                    const matchingDebt = sess.debts.find(d => d.from === debt.from && d.to === debt.to);
                    if (matchingDebt) {
                        candidates.push({ exp, debt: matchingDebt, diff: Math.abs(matchingDebt.amount - debt.amount) });
                    }
                }
                if (candidates.length > 0) {
                    candidates.sort((a, b) => a.diff - b.diff);
                    targetExpense = candidates[0].exp;
                }
            }

            if (!targetExpense) {
                const eligible = getEligibleExpensesForDebt(debt, activeSplit.expenses, activeSplit.participants);
                if (eligible.length > 0) {
                    targetExpense = eligible[0];
                } else if (allPrimaries.length === 1) {
                    targetExpense = allPrimaries[0];
                }
            }

            const targetExpenseId = targetExpense ? targetExpense.id : (debt.expenseId || null);
            const expenseTitle = targetExpense ? targetExpense.title : (debt.expenseTitle || null);

            // Settle creates a custom expense compensating the debt
            const settlementExpense = {
                id: 'exp-settle-' + Date.now(),
                title: expenseTitle ? `Settlement for ${expenseTitle}: ${debt.from} paid ${debt.to}` : `Settlement: ${debt.from} paid ${debt.to}`,
                amount: debt.amount,
                paidBy: debt.from,
                date: new Date().toISOString().split('T')[0],
                attachment: null,
                splitType: 'custom',
                isSettlement: true,
                type: 'SETTLEMENT',
                linked_expense_id: targetExpenseId,
                expenseId: targetExpenseId,
                relatedExpenseId: targetExpenseId,
                shares: {
                    [debt.to]: debt.amount
                }
            };

            // Set shares to 0 for everyone else
            activeSplit.participants.forEach(p => {
                const pName = getParticipantName(p);
                const pEmail = getParticipantEmail(p);
                if (pName !== debt.to && (!pEmail || pEmail !== debt.to)) {
                    settlementExpense.shares[pName] = 0;
                    if (pEmail) settlementExpense.shares[pEmail] = 0;
                }
            });

            try {
                const createdSettlement = await splitExpenseService.addExpense(selectedSplitId, settlementExpense);
                const finalSettlement = {
                    ...createdSettlement,
                    title: settlementExpense.title,
                    amount: settlementExpense.amount,
                    paidBy: settlementExpense.paidBy,
                    shares: settlementExpense.shares,
                    isSettlement: true,
                    type: 'SETTLEMENT',
                    linked_expense_id: targetExpenseId,
                    expenseId: targetExpenseId,
                    relatedExpenseId: targetExpenseId
                };
                const updatedSplits = splits.map(s => {
                    if (s.id === selectedSplitId) {
                        return {
                            ...s,
                            expenses: [finalSettlement, ...s.expenses]
                        };
                    }
                    return s;
                });
                setSplits(updatedSplits);
                try {
                    localStorage.setItem('cliks_splits_data', JSON.stringify(updatedSplits));
                } catch {}
                alert('Settlement logged perfectly!');
            } catch (err) {
                console.error("Error saving settlement to backend:", err);
                // Fallback to local state update
                const updatedSplits = splits.map(s => {
                    if (s.id === selectedSplitId) {
                        return {
                            ...s,
                            expenses: [settlementExpense, ...s.expenses]
                        };
                    }
                    return s;
                });
                setSplits(updatedSplits);
                try {
                    localStorage.setItem('cliks_splits_data', JSON.stringify(updatedSplits));
                } catch {}
                alert('Settlement logged perfectly!');
            }
        }
    };

    const openCustomPayModal = (debt) => {
        setCustomPayDebt(debt);
        const eligible = getEligibleExpensesForDebt(debt, activeSplit?.expenses || [], activeSplit?.participants || []);
        if (debt.expenseId) {
            setCustomPayExpenseId(debt.expenseId);
            const chosen = eligible.find(e => String(e.id) === String(debt.expenseId));
            const rawShare = chosen ? (parseFloat(chosen.memberShare) || debt.amount) : debt.amount;
            const amountToPay = customPayDebt ? Math.min(rawShare, customPayDebt.amount) : rawShare;
            setCustomPayAmount(String(amountToPay));
        } else if (eligible.length > 0) {
            setCustomPayExpenseId(eligible[0].id);
            const rawShare = parseFloat(eligible[0].memberShare) || debt.amount;
            const amountToPay = Math.min(rawShare, debt.amount);
            setCustomPayAmount(String(amountToPay));
        } else {
            setCustomPayExpenseId('general');
            setCustomPayAmount(String(debt.amount));
        }
        setIsCustomPayModalOpen(true);
    };

    const handleSelectExpenseForPay = (expId) => {
        setCustomPayExpenseId(expId);
        const eligible = getEligibleExpensesForDebt(customPayDebt, activeSplit?.expenses || [], activeSplit?.participants || []);
        const chosen = eligible.find(e => String(e.id) === String(expId));
        if (chosen) {
            const rawShare = parseFloat(chosen.memberShare) || (customPayDebt?.amount || 0);
            const amountToPay = customPayDebt ? Math.min(rawShare, customPayDebt.amount) : rawShare;
            setCustomPayAmount(String(amountToPay));
        }
    };

    const handleCustomPaySubmit = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!activeSplit || !customPayDebt) return;

        const payAmt = parseFloat(customPayAmount);
        if (!payAmt || payAmt <= 0) {
            alert("Please enter a valid payment amount greater than 0.");
            return;
        }

        if (customPayDebt && payAmt > customPayDebt.amount) {
            alert(`Payment amount cannot exceed the debtor's net outstanding debt of ${activeSplit.currencySymbol || '₹'}${customPayDebt.amount.toLocaleString()}.`);
            return;
        }

        const eligible = getEligibleExpensesForDebt(customPayDebt, activeSplit.expenses, activeSplit.participants);
        let chosenExp = eligible.find(exp => String(exp.id) === String(customPayExpenseId));
        if (!chosenExp && customPayExpenseId !== 'general') {
            chosenExp = activeSplit.expenses.find(exp => String(exp.id) === String(customPayExpenseId));
        }
        if (!chosenExp && customPayDebt.expenseId) {
            chosenExp = activeSplit.expenses.find(exp => String(exp.id) === String(customPayDebt.expenseId));
        }
        const allPrimaries = (activeSplit.expenses || []).filter(item => isPrimaryExpense(item));
        if (!chosenExp && allPrimaries.length === 1) {
            chosenExp = allPrimaries[0];
        }

        const targetExpenseId = chosenExp ? chosenExp.id : (customPayExpenseId !== 'general' && customPayExpenseId ? customPayExpenseId : (customPayDebt.expenseId || (allPrimaries.length === 1 ? allPrimaries[0].id : null)));
        const expenseTitle = chosenExp ? chosenExp.title : (customPayDebt.expenseTitle || 'Expense');

        // Requirement: Settlement for [Expense Title]: [From] paid [To]
        const settlementTitle = `Settlement for ${expenseTitle}: ${customPayDebt.from} paid ${customPayDebt.to}`;

        const settlementExpense = {
            id: 'exp-settle-' + Date.now(),
            title: settlementTitle,
            amount: payAmt,
            paidBy: customPayDebt.from,
            date: new Date().toISOString().split('T')[0],
            attachment: null,
            splitType: 'custom',
            isSettlement: true,
            type: 'SETTLEMENT',
            linked_expense_id: targetExpenseId,
            expenseId: targetExpenseId,
            relatedExpenseId: targetExpenseId,
            shares: {
                [customPayDebt.to]: payAmt
            }
        };

        // Set shares to 0 for everyone else
        activeSplit.participants.forEach(p => {
            const pName = getParticipantName(p);
            const pEmail = getParticipantEmail(p);
            if (pName !== customPayDebt.to && (!pEmail || pEmail !== customPayDebt.to)) {
                settlementExpense.shares[pName] = 0;
                if (pEmail) settlementExpense.shares[pEmail] = 0;
            }
        });

        try {
            const createdSettlement = await splitExpenseService.addExpense(selectedSplitId, settlementExpense);
            const finalSettlement = {
                ...createdSettlement,
                title: settlementExpense.title,
                amount: settlementExpense.amount,
                paidBy: settlementExpense.paidBy,
                shares: settlementExpense.shares,
                isSettlement: true,
                type: 'SETTLEMENT',
                linked_expense_id: targetExpenseId,
                expenseId: targetExpenseId,
                relatedExpenseId: targetExpenseId
            };
            const updatedSplits = splits.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        expenses: [finalSettlement, ...s.expenses]
                    };
                }
                return s;
            });
            setSplits(updatedSplits);
            try {
                localStorage.setItem('cliks_splits_data', JSON.stringify(updatedSplits));
            } catch {}
            alert(`✨ Settlement for "${expenseTitle}" logged successfully!`);
        } catch (err) {
            console.error("Error saving custom settlement to backend:", err);
            const updatedSplits = splits.map(s => {
                if (s.id === selectedSplitId) {
                    return {
                        ...s,
                        expenses: [settlementExpense, ...s.expenses]
                    };
                }
                return s;
            });
            setSplits(updatedSplits);
            try {
                localStorage.setItem('cliks_splits_data', JSON.stringify(updatedSplits));
            } catch {}
            alert(`✨ Settlement for "${expenseTitle}" logged successfully!`);
        } finally {
            setIsCustomPayModalOpen(false);
            setCustomPayDebt(null);
            setCustomPayExpenseId('');
            setCustomPayAmount('');
        }
    };

    const handleShareGroup = () => {
        if (!activeSplit) return;
        const groupTotal = calculateGroupOutlay(activeSplit.expenses);
        let summaryText = `📊 SPLITWISE STATEMENT: ${activeSplit.title}\n`;
        summaryText += `Total Spent: ${activeSplit.currencySymbol}${groupTotal.toLocaleString()}\n\n`;
        summaryText += `👥 NET BALANCES:\n`;
        activeSplit.participants.forEach(p => {
            const pName = getParticipantName(p);
            const pEmail = getParticipantEmail(p);
            const displayName = formatDisplayName(p) || pName;
            const bal = calculatedBalances.members[pName] !== undefined
                ? calculatedBalances.members[pName]
                : (pEmail && calculatedBalances.members[pEmail] !== undefined ? calculatedBalances.members[pEmail] : 0);
            const sign = bal > 0.001 ? '+' : bal < -0.001 ? '-' : '';
            summaryText += `- ${displayName}: ${sign}${activeSplit.currencySymbol}${Math.abs(bal).toLocaleString(undefined, { minimumFractionDigits: 2 })}\n`;
        });
        summaryText += `\n🤝 SIMPLIFIED SETTLEMENTS:\n`;
        if (calculatedBalances.debts.length === 0) {
            summaryText += `All accounts completely settled! 🎉\n`;
        } else {
            calculatedBalances.debts.forEach(d => {
                const fromDisplay = formatDisplayName(d.from) || d.from;
                const toDisplay = formatDisplayName(d.to) || d.to;
                summaryText += `- ${fromDisplay} owes ${toDisplay} ${activeSplit.currencySymbol}${(parseFloat(d.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}\n`;
            });
        }
        
        navigator.clipboard.writeText(summaryText);
        alert('📋 Splitwise statement summary copied to clipboard!');
    };

    const handleDownloadPDF = () => {
        if (!activeSplit) return;
        const groupTotal = calculateGroupOutlay(activeSplit.expenses);
        const escapeHtml = (str = '') => String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

        const memberBalancesHTML = activeSplit.participants.map(m => {
            const mName = getParticipantName(m);
            const mEmail = getParticipantEmail(m);
            const displayName = formatDisplayName(m) || mName;
            const bal = calculatedBalances.members[mName] !== undefined
                ? calculatedBalances.members[mName]
                : (mEmail && calculatedBalances.members[mEmail] !== undefined ? calculatedBalances.members[mEmail] : 0);
            const balClass = bal > 0.001 ? 'balance-positive' : bal < -0.001 ? 'balance-negative' : '';
            const sign = bal > 0.001 ? '+' : bal < -0.001 ? '-' : '';
            const formattedBal = Math.abs(bal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            return `
                <tr>
                    <td style="overflow-wrap: anywhere; word-break: break-word;"><strong>${escapeHtml(displayName)}</strong></td>
                    <td class="${balClass}" style="text-align: right; font-weight: 700; white-space: nowrap;">${sign}${escapeHtml(activeSplit.currencySymbol)}${formattedBal}</td>
                </tr>
            `;
        }).join('');

        const debtsHTML = calculatedBalances.debts.length === 0 
            ? `<tr><td colspan="2" style="text-align: center; color: #059669; font-weight: 700; padding: 15px;">All accounts completely settled! 🎉</td></tr>`
            : calculatedBalances.debts.map(d => {
                const fromDisplay = formatDisplayName(d.from) || d.from;
                const toDisplay = formatDisplayName(d.to) || d.to;
                return `
                <tr>
                    <td style="overflow-wrap: anywhere; word-break: break-word;"><strong>${escapeHtml(fromDisplay)}</strong> owes <strong>${escapeHtml(toDisplay)}</strong></td>
                    <td style="text-align: right; color: #2563EB; font-weight: 800; white-space: nowrap;">${escapeHtml(activeSplit.currencySymbol)}${(parseFloat(d.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
            `;
            }).join('');

        const expensesHTML = activeSplit.expenses.length === 0
            ? `<tr><td colspan="5" style="text-align: center; padding: 20px; color: #64748B;">No expenses logged yet.</td></tr>`
            : activeSplit.expenses.map(e => `
                <tr>
                    <td style="white-space: nowrap;">${escapeHtml(e.date || '')}</td>
                    <td style="overflow-wrap: anywhere; word-break: break-word;"><strong>${escapeHtml(e.title || '')}</strong></td>
                    <td style="overflow-wrap: anywhere; word-break: break-word;">${escapeHtml(formatDisplayName(e.paidBy) || e.paidBy)}</td>
                    <td><span class="badge">${escapeHtml(e.splitType || 'EQUAL')}</span></td>
                    <td style="text-align: right; font-weight: 700; white-space: nowrap;">${escapeHtml(activeSplit.currencySymbol)}${(parseFloat(e.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
            `).join('');

        const statementHTML = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8" />
                <title>Split Statement - ${escapeHtml(activeSplit.title)}</title>
                <style>
                    @page { size: A4 portrait; margin: 0; }
                    * { box-sizing: border-box; }
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 14mm; color: #1E293B; background: white; margin: 0; width: 100%; }
                    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 3px solid #064E3B; padding-bottom: 18px; margin-bottom: 22px; width: 100%; }
                    .header-left { flex: 1 1 auto; min-width: 0; }
                    .logo-area { display: flex; align-items: center; gap: 8px; }
                    .logo { font-size: 24px; font-weight: 900; color: #064E3B; letter-spacing: -0.5px; }
                    .logo-sub { font-size: 11px; font-weight: 700; color: #16A34A; text-transform: uppercase; letter-spacing: 1px; }
                    .title { font-size: 22px; font-weight: 900; color: #0F172A; margin: 10px 0 0 0; overflow-wrap: anywhere; word-break: break-word; line-height: 1.25; }
                    .subtitle { font-size: 13px; color: #64748B; margin-top: 5px; font-weight: 500; overflow-wrap: anywhere; word-break: break-word; }
                    .outlay-box { background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 14px; padding: 12px 18px; text-align: right; min-width: 160px; flex-shrink: 0; }
                    .outlay-title { font-size: 11px; font-weight: 800; color: #047857; text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.5px; }
                    .outlay-amount { font-size: 22px; font-weight: 900; color: #065F46; white-space: nowrap; }
                    .section-title { font-size: 13px; font-weight: 900; color: #064E3B; text-transform: uppercase; border-bottom: 2px solid #E2E8F0; padding-bottom: 6px; margin-top: 22px; margin-bottom: 12px; letter-spacing: 0.5px; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; table-layout: fixed; }
                    th { background: #F8FAFC; text-align: left; padding: 10px 12px; font-size: 11px; font-weight: 800; color: #475569; border-bottom: 1.5px solid #E2E8F0; text-transform: uppercase; }
                    td { padding: 10px 12px; font-size: 12.5px; color: #334155; border-bottom: 1px solid #F1F5F9; overflow-wrap: anywhere; word-break: break-word; }
                    .badge { background: #EFF6FF; color: #1E40AF; padding: 2px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; }
                    .balance-positive { color: #16A34A; font-weight: 800; }
                    .balance-negative { color: #DC2626; font-weight: 800; }
                    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
                    .footer { text-align: center; font-size: 11px; color: #94A3B8; margin-top: 36px; border-top: 1px solid #E2E8F0; padding-top: 15px; font-weight: 500; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="header-left">
                        <div class="logo-area">
                            <span class="logo">CliKs</span>
                            <span class="logo-sub">Business</span>
                        </div>
                        <h1 class="title">${escapeHtml(activeSplit.title)}</h1>
                        <p class="subtitle">${escapeHtml(activeSplit.description || 'Split Ticket Statement')}</p>
                    </div>
                    <div class="outlay-box">
                        <div class="outlay-title">Total Outlay</div>
                        <div class="outlay-amount">${escapeHtml(activeSplit.currencySymbol)}${groupTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                </div>

                <div class="grid-2">
                    <div>
                        <div class="section-title">Individual Balances</div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="text-align: left;">Member</th>
                                    <th style="text-align: right;">Net Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${memberBalancesHTML}
                            </tbody>
                        </table>
                    </div>
                    <div>
                        <div class="section-title">Simplified Debts</div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="text-align: left;">Debt Settlement</th>
                                    <th style="text-align: right;">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${debtsHTML}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="section-title">Logged Expenses Ledger</div>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%;">Date</th>
                            <th style="width: 40%;">Description</th>
                            <th style="width: 20%;">Paid By</th>
                            <th style="width: 13%;">Protocol</th>
                            <th style="text-align: right; width: 12%;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${expensesHTML}
                    </tbody>
                </table>

                <div class="footer">
                    Generated via CLIKS Business Ledger on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })}. All rights reserved.
                </div>
            </body>
            </html>
        `;

        // Print directly in the current page via invisible iframe (avoids opening/leaving blank about:blank tabs)
        const oldFrame = document.getElementById('split-print-frame');
        if (oldFrame) {
            oldFrame.remove();
        }

        const iframe = document.createElement('iframe');
        iframe.id = 'split-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.style.visibility = 'hidden';

        document.body.appendChild(iframe);

        const printDoc = iframe.contentWindow.document;
        printDoc.open();
        printDoc.write(statementHTML);
        printDoc.close();

        iframe.contentWindow.focus();
        setTimeout(() => {
            try {
                iframe.contentWindow.print();
            } catch (err) {
                console.warn('Iframe print fallback to window:', err);
                const win = window.open('', '_blank');
                if (win) {
                    win.document.write(statementHTML);
                    win.document.close();
                    win.focus();
                    win.print();
                    win.onafterprint = () => win.close();
                }
            }
            setTimeout(() => {
                if (iframe.parentNode) {
                    iframe.parentNode.removeChild(iframe);
                }
            }, 2500);
        }, 350);
    };

    const hasInvalidCustomShares = expenseForm.splitType === 'custom' && (
        !activeSplit?.participants ||
        activeSplit.participants.length === 0 ||
        activeSplit.participants.some(p => {
            const pName = getParticipantName(p);
            const pEmail = getParticipantEmail(p);
            const val = expenseForm.shares?.[pName] !== undefined ? expenseForm.shares[pName] : (pEmail ? expenseForm.shares?.[pEmail] : undefined);
            if (val === undefined || val === null || String(val).trim() === '') return true;
            const num = Number(val);
            return isNaN(num) || num < 0;
        }) ||
        (() => {
            const totalAmt = parseFloat(expenseForm.amount) || 0;
            if (totalAmt <= 0) return true;
            const sum = activeSplit.participants.reduce((s, p) => {
                const pName = getParticipantName(p);
                const pEmail = getParticipantEmail(p);
                const val = expenseForm.shares?.[pName] !== undefined ? expenseForm.shares[pName] : (pEmail ? expenseForm.shares?.[pEmail] : 0);
                return s + (parseFloat(val) || 0);
            }, 0);
            return Math.abs(totalAmt - sum) > 0.1;
        })()
    );

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            
            {/* Header Dashboard Banner */}
            <div className="no-print" style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.2rem' }}>
                        <div style={{ 
                            width: '36px', 
                            height: '36px', 
                            borderRadius: '12px', 
                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            color: 'white', 
                            boxShadow: '0 4px 10px rgba(27, 107, 58, 0.15)' 
                        }}>
                            <CreditCard size={18} />
                        </div>
                        <h1 style={{ fontSize: '1.4rem', fontWeight: '850', color: '#064E3B', letterSpacing: '-0.02em', margin: 0 }}>Splitwise & Collect</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: '500', margin: 0 }}>Divide collaborative bills, track expenses, and simplify balances with team members.</p>
                </div>

                {!selectedSplitId && (
                    <button 
                        onClick={() => {
                            setEditingGroupId(null);
                            setGroupForm({ title: '', currency: 'INR', description: '', participants: getInitialParticipants() });
                            setNewParticipantName('');
                            setNewParticipantEmail('');
                            setEmailError('');
                            setIsCreateGroupModalOpen(true);
                        }}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.4rem', 
                            padding: '0.65rem 1.15rem', borderRadius: '12px', 
                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', 
                            fontWeight: '850', fontSize: '0.82rem', cursor: 'pointer',
                            boxShadow: '0 4px 12px rgba(27, 107, 58, 0.15)',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                        }}
                    >
                        <Plus size={16} strokeWidth={3} />
                        New Split Ticket
                    </button>
                )}
            </div>

            {/* Scrollable Container Wrapper */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                <AnimatePresence mode="wait">
                    {!selectedSplitId ? (
                        
                        // ── ALL SPLITS VIEW ──
                        <Motion.div 
                            key="splits-list"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', height: '100%' }}
                        >
                            {/* Search bar */}
                            <div style={{ background: 'white', borderRadius: '14px', padding: '0.6rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #E2E8F0', maxWidth: '320px', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}>
                                <Search size={16} color="#94A3B8" />
                                <input
                                    style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontWeight: '600', fontSize: '0.85rem', color: '#1E293B' }}
                                    type="text"
                                    placeholder="Search split tickets..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>

                            {/* Splits Cards Grid */}
                            {loading ? (
                                <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
                                    <div style={{ textAlign: 'center', padding: '2rem' }}>
                                        <Motion.div
                                            animate={{ rotate: 360 }}
                                            transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                                            style={{ width: '36px', height: '36px', border: '3px solid #E2E8F0', borderTopColor: '#064E3B', borderRadius: '50%', margin: '0 auto 1rem auto' }}
                                        />
                                        <p style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: '750' }}>Loading Split Tickets...</p>
                                    </div>
                                </div>
                            ) : filteredSplits.length === 0 ? (
                                <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
                                    <div style={{ textAlign: 'center', padding: '2rem' }}>
                                        <Users size={48} style={{ color: '#CBD5E1', marginBottom: '1rem' }} />
                                        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#334155', margin: '0 0 0.25rem 0' }}>No Active Split Tickets</h3>
                                        <p style={{ fontSize: '0.85rem', color: '#64748B', maxWidth: '320px', margin: 0 }}>Create a new split ticket to begin tracking collaborative expenses with your co-workers.</p>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
                                    {filteredSplits
                                        .sort((a, b) => {
                                            const aPinned = pinnedSplitIds.includes(a.id);
                                            const bPinned = pinnedSplitIds.includes(b.id);
                                            if (aPinned && !bPinned) return -1;
                                            if (!aPinned && bPinned) return 1;
                                            return 0;
                                        })
                                        .map(s => {
                                            const groupTotal = calculateGroupOutlay(s.expenses);
                                            const isPinned = pinnedSplitIds.includes(s.id);
                                            const myMember = (s.participants || []).find(p => {
                                                const pEmail = getParticipantEmail(p).toLowerCase();
                                                return (currentUserEmail && pEmail === currentUserEmail) || (currentUserName && getParticipantName(p).toLowerCase() === currentUserName.toLowerCase());
                                            });
                                            const isPendingInvite = myMember && getParticipantStatus(myMember) === 'pending';
                                            const isDeclinedInvite = myMember && (getParticipantStatus(myMember) === 'declined' || getParticipantStatus(myMember) === 'rejected');
                                            const isOwner = (s.user_id && user?.id && String(s.user_id) === String(user.id)) || (myMember && isParticipantAdmin(myMember));
                                            const memberRole = getParticipantRole(myMember);
                                            const canEditTicket = isOwner || memberRole === 'editor' || memberRole === 'admin';
                                            const canDeleteTicket = isOwner;

                                            return (
                                                <div 
                                                    key={s.id} 
                                                    onClick={() => {
                                                        if (isPendingInvite) {
                                                            return; // Cannot enter split until accepted!
                                                        }
                                                        setSelectedSplitId(s.id);
                                                    }}
                                                    style={{ 
                                                        background: 'white', 
                                                        borderRadius: '20px', 
                                                        border: isPendingInvite ? '2px solid #F59E0B' : isDeclinedInvite ? '2px solid #FCA5A5' : '1.5px solid #E2E8F0', 
                                                        padding: '1.5rem', 
                                                        cursor: isPendingInvite ? 'default' : 'pointer',
                                                        boxShadow: isPendingInvite ? '0 4px 12px rgba(245, 158, 11, 0.1)' : isDeclinedInvite ? '0 4px 12px rgba(239, 68, 68, 0.08)' : '0 4px 6px -1px rgba(0,0,0,0.02)',
                                                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                                                        position: 'relative',
                                                        overflow: 'hidden'
                                                    }}
                                                    onMouseOver={(e) => {
                                                        e.currentTarget.style.borderColor = isPendingInvite ? '#D97706' : isDeclinedInvite ? '#EF4444' : '#1B6B3A';
                                                        e.currentTarget.style.transform = isPendingInvite ? 'none' : 'translateY(-2px)';
                                                        e.currentTarget.style.boxShadow = isPendingInvite ? '0 4px 12px rgba(245, 158, 11, 0.15)' : '0 10px 15px -3px rgba(0,0,0,0.05)';
                                                    }}
                                                    onMouseOut={(e) => {
                                                        e.currentTarget.style.borderColor = isPendingInvite ? '#F59E0B' : isDeclinedInvite ? '#FCA5A5' : '#E2E8F0';
                                                        e.currentTarget.style.transform = 'translateY(0)';
                                                        e.currentTarget.style.boxShadow = isPendingInvite ? '0 4px 12px rgba(245, 158, 11, 0.1)' : '0 4px 6px -1px rgba(0,0,0,0.02)';
                                                    }}
                                                >
                                                    {/* Card Header */}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.75rem', minWidth: 0 }}>
                                                        <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                                                            <h3 
                                                                style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#0F172A', display: 'flex', alignItems: 'flex-start', gap: '6px', minWidth: 0 }}
                                                                title={s.title}
                                                            >
                                                                <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', flex: 1, minWidth: 0 }}>
                                                                    {s.title}
                                                                </span>
                                                                {isPinned && (
                                                                    <Pin size={12} style={{ color: '#004aad', transform: 'rotate(45deg)', flexShrink: 0, marginTop: '4px' }} />
                                                                )}
                                                            </h3>
                                                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '5px' }}>
                                                                <span style={{ fontSize: '0.65rem', color: '#64748B', fontWeight: '750', textTransform: 'uppercase', background: '#F1F5F9', padding: '2px 8px', borderRadius: '6px' }}>
                                                                    {s.currency}
                                                                </span>
                                                                {isDeclinedInvite ? (
                                                                    <span style={{
                                                                        fontSize: '0.65rem',
                                                                        fontWeight: '800',
                                                                        background: '#FEF2F2',
                                                                        color: '#DC2626',
                                                                        border: '1px solid #FCA5A5',
                                                                        padding: '2px 8px',
                                                                        borderRadius: '6px',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px'
                                                                    }}>
                                                                        <X size={11} strokeWidth={2.5} /> Declined
                                                                    </span>
                                                                ) : (
                                                                    <span style={{ 
                                                                        fontSize: '0.65rem', 
                                                                        fontWeight: '800', 
                                                                        background: isOwner ? '#F5F3FF' : (memberRole === 'editor' ? '#EFF6FF' : '#FFFBEB'),
                                                                        color: isOwner ? '#7C3AED' : (memberRole === 'editor' ? '#2563EB' : '#D97706'),
                                                                        border: isOwner ? '1px solid #DDD6FE' : (memberRole === 'editor' ? '1px solid #BFDBFE' : '1px solid #FDE68A'),
                                                                        padding: '2px 8px', 
                                                                        borderRadius: '6px',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px'
                                                                    }}>
                                                                        {isOwner ? (
                                                                            <><Crown size={11} strokeWidth={2.5} /> Admin</>
                                                                        ) : memberRole === 'editor' ? (
                                                                            <><Pencil size={11} strokeWidth={2.5} /> Editor</>
                                                                        ) : (
                                                                            <><Eye size={11} strokeWidth={2.5} /> Viewer</>
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div style={{ position: 'relative', display: 'inline-block' }}>
                                                            <button 
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveMenuId(activeMenuId === s.id ? null : s.id);
                                                                }}
                                                                style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}
                                                                onMouseOver={(e) => e.currentTarget.style.color = '#004aad'}
                                                                onMouseOut={(e) => e.currentTarget.style.color = '#94A3B8'}
                                                            >
                                                                <MoreVertical size={16} />
                                                            </button>
                                                            
                                                            {activeMenuId === s.id && (
                                                                <div style={{
                                                                    position: 'absolute',
                                                                    right: 0,
                                                                    top: '100%',
                                                                    background: 'white',
                                                                    borderRadius: '12px',
                                                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.05)',
                                                                    border: '1px solid #E2E8F0',
                                                                    padding: '6px',
                                                                    zIndex: 100,
                                                                    minWidth: '160px',
                                                                    textAlign: 'left'
                                                                }}>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            const next = pinnedSplitIds.includes(s.id)
                                                                                ? pinnedSplitIds.filter(id => id !== s.id)
                                                                                : [...pinnedSplitIds, s.id];
                                                                            setPinnedSplitIds(next);
                                                                            localStorage.setItem('cliks_pinned_splits', JSON.stringify(next));
                                                                            setActiveMenuId(null);
                                                                        }}
                                                                        style={{
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            gap: '8px',
                                                                            width: '100%',
                                                                            padding: '8px 12px',
                                                                            border: 'none',
                                                                            background: 'none',
                                                                            color: '#334155',
                                                                            fontSize: '0.85rem',
                                                                            fontWeight: '600',
                                                                            cursor: 'pointer',
                                                                            borderRadius: '8px',
                                                                            transition: 'background 0.2s'
                                                                        }}
                                                                        onMouseOver={(e) => e.currentTarget.style.background = '#F1F5F9'}
                                                                        onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                                                                    >
                                                                        <Pin size={14} style={{ color: '#004aad', transform: isPinned ? 'rotate(45deg)' : 'none' }} />
                                                                        {isPinned ? 'Unpin Ticket' : 'Pin to top'}
                                                                    </button>
                                                                    {canEditTicket && (
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setEditingGroupId(s.id);
                                                                                setGroupForm({
                                                                                    title: s.title,
                                                                                    currency: s.currency,
                                                                                    description: s.description || '',
                                                                                    participants: [...s.participants]
                                                                                });
                                                                                setIsCreateGroupModalOpen(true);
                                                                                setActiveMenuId(null);
                                                                            }}
                                                                            style={{
                                                                                display: 'flex',
                                                                                alignItems: 'center',
                                                                                gap: '8px',
                                                                                width: '100%',
                                                                                padding: '8px 12px',
                                                                                border: 'none',
                                                                                background: 'none',
                                                                                color: '#334155',
                                                                                fontSize: '0.85rem',
                                                                                fontWeight: '600',
                                                                                cursor: 'pointer',
                                                                                borderRadius: '8px',
                                                                                transition: 'background 0.2s'
                                                                            }}
                                                                            onMouseOver={(e) => e.currentTarget.style.background = '#F1F5F9'}
                                                                            onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                                                                        >
                                                                            <Pencil size={14} style={{ color: '#004aad' }} />
                                                                            Edit Ticket
                                                                        </button>
                                                                    )}
                                                                    {canDeleteTicket && (
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleDeleteGroup(s.id);
                                                                                setActiveMenuId(null);
                                                                            }}
                                                                            style={{
                                                                                display: 'flex',
                                                                                alignItems: 'center',
                                                                                gap: '8px',
                                                                                width: '100%',
                                                                                padding: '8px 12px',
                                                                                border: 'none',
                                                                                background: 'none',
                                                                                color: '#EF4444',
                                                                                fontSize: '0.85rem',
                                                                                fontWeight: '600',
                                                                                cursor: 'pointer',
                                                                                borderRadius: '8px',
                                                                                transition: 'background 0.2s'
                                                                            }}
                                                                            onMouseOver={(e) => e.currentTarget.style.background = '#FEF2F2'}
                                                                            onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                                                                        >
                                                                            <Trash2 size={14} style={{ color: '#EF4444' }} />
                                                                            Delete Ticket
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    
                                                    <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: '#64748B', lineHeight: '1.4', height: '36px', overflow: 'hidden', textOverflow: 'ellipsis', overflowWrap: 'anywhere', wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                                        {s.description || 'No description provided.'}
                                                    </p>

                                                    {/* Participant Badges Preview */}
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', marginBottom: '0.85rem', minWidth: 0 }}>
                                                        {(s.participants || []).slice(0, 4).map((p, pIdx) => {
                                                            const pName = formatDisplayName(p, s);
                                                            const pRole = getParticipantRole(p);
                                                            const pIsAdmin = isParticipantAdmin(p);
                                                            return (
                                                                <span key={pIdx} style={{
                                                                    fontSize: '0.68rem',
                                                                    fontWeight: '700',
                                                                    color: '#475569',
                                                                    background: '#F8FAFC',
                                                                    border: '1px solid #E2E8F0',
                                                                    padding: '2px 7px',
                                                                    borderRadius: '6px',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '3px',
                                                                    maxWidth: '100%',
                                                                    overflow: 'hidden',
                                                                    textOverflow: 'ellipsis',
                                                                    whiteSpace: 'nowrap'
                                                                }}>
                                                                    {pIsAdmin ? <Crown size={9} style={{ color: '#047857', flexShrink: 0 }} /> : pRole === 'editor' ? <Pencil size={9} style={{ color: '#2563EB', flexShrink: 0 }} /> : <Eye size={9} style={{ color: '#D97706', flexShrink: 0 }} />}
                                                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pName}</span>
                                                                </span>
                                                            );
                                                        })}
                                                        {(s.participants || []).length > 4 && (
                                                            <span style={{ fontSize: '0.68rem', fontWeight: '700', color: '#94A3B8' }}>
                                                                +{(s.participants || []).length - 4} more
                                                            </span>
                                                        )}
                                                    </div>

                                                    {isDeclinedInvite && (
                                                        <div 
                                                            onClick={(e) => e.stopPropagation()}
                                                            style={{
                                                                background: '#FEF2F2',
                                                                border: '1.5px solid #FCA5A5',
                                                                borderRadius: '12px',
                                                                padding: '0.65rem 0.85rem',
                                                                marginBottom: '0.85rem',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                gap: '0.5rem'
                                                            }}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', fontWeight: '800', color: '#991B1B' }}>
                                                                <X size={14} />
                                                                <span>Declined Split and Collect</span>
                                                            </div>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleRespondInvite(s.id, 'accepted');
                                                                }}
                                                                style={{
                                                                    padding: '5px 12px',
                                                                    borderRadius: '8px',
                                                                    background: '#1B6B3A',
                                                                    color: 'white',
                                                                    border: 'none',
                                                                    fontWeight: '800',
                                                                    fontSize: '0.74rem',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                Re-join Split
                                                            </button>
                                                        </div>
                                                    )}
                                                    
                                                    {isPendingInvite && (
                                                        <div 
                                                            onClick={(e) => e.stopPropagation()}
                                                            style={{
                                                                background: '#FEF3C7',
                                                                border: '1.5px solid #F59E0B',
                                                                borderRadius: '12px',
                                                                padding: '0.65rem 0.85rem',
                                                                marginBottom: '0.85rem',
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                gap: '0.4rem'
                                                            }}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', fontWeight: '800', color: '#92400E' }}>
                                                                <Mail size={14} />
                                                                <span>Split Request: {getParticipantRole(myMember) === 'editor' ? 'Edit Access' : 'View Only'}</span>
                                                            </div>
                                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleRespondInvite(s.id, 'accepted');
                                                                    }}
                                                                    style={{
                                                                        flex: 1,
                                                                        padding: '6px 10px',
                                                                        borderRadius: '8px',
                                                                        background: '#1B6B3A',
                                                                        color: 'white',
                                                                        border: 'none',
                                                                        fontWeight: '850',
                                                                        fontSize: '0.75rem',
                                                                        cursor: 'pointer',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        gap: '4px'
                                                                    }}
                                                                >
                                                                    <Check size={13} strokeWidth={3} /> Accept & Join
                                                                </button>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleRespondInvite(s.id, 'rejected');
                                                                    }}
                                                                    style={{
                                                                        padding: '5px 8px',
                                                                        borderRadius: '8px',
                                                                        background: 'white',
                                                                        color: '#DC2626',
                                                                        border: '1px solid #FCA5A5',
                                                                        fontWeight: '800',
                                                                        fontSize: '0.74rem',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                >
                                                                    Decline
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Card Footer Statistics */}
                                                    <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#1B6B3A' }}>
                                                            <Users size={14} />
                                                            <span style={{ fontSize: '0.75rem', fontWeight: '800' }}>{s.participants.length} Members</span>
                                                        </div>
                                                        <div style={{ textAlign: 'right' }}>
                                                            <span style={{ display: 'block', fontSize: '0.6rem', color: '#64748B', fontWeight: '800', textTransform: 'uppercase' }}>Total Spent</span>
                                                            <span style={{ fontSize: '1.05rem', fontWeight: '950', color: '#064E3B' }}>
                                                                {s.currencySymbol}{groupTotal.toLocaleString()}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                </div>
                            )}
                        </Motion.div>
                    ) : (
                        
                        // ── DETAILED SPLIT VIEW ──
                        <Motion.div 
                            key="split-detail"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1.25rem' }}
                        >
                            {(currentUserStatus === 'pending' || currentUserStatus === 'declined' || currentUserStatus === 'rejected') && !isSplitAdmin ? (
                                /* Invitation Pending or Declined Gate */
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', maxWidth: '640px', margin: '2rem auto' }}>
                                    <button 
                                        onClick={() => setSelectedSplitId(null)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', border: 'none', background: 'transparent', color: '#064E3B', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', padding: 0, alignSelf: 'flex-start' }}
                                    >
                                        <ChevronLeft size={18} strokeWidth={2.5} /> Back to all tickets
                                    </button>

                                    {currentUserStatus === 'declined' || currentUserStatus === 'rejected' ? (
                                        <div style={{
                                            background: 'white',
                                            borderRadius: '24px',
                                            border: '2px solid #FCA5A5',
                                            padding: '2.5rem 2rem',
                                            boxShadow: '0 12px 32px rgba(239, 68, 68, 0.1)',
                                            textAlign: 'center',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '1.25rem'
                                        }}>
                                            <div style={{
                                                width: '64px',
                                                height: '64px',
                                                borderRadius: '20px',
                                                background: '#FEF2F2',
                                                border: '2px solid #FECACA',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: '#DC2626'
                                            }}>
                                                <X size={32} />
                                            </div>

                                            <div>
                                                <span style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '5px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: '850',
                                                    textTransform: 'uppercase',
                                                    background: '#FEF2F2',
                                                    color: '#DC2626',
                                                    border: '1px solid #FCA5A5',
                                                    padding: '3px 10px',
                                                    borderRadius: '9999px',
                                                    marginBottom: '0.75rem'
                                                }}>
                                                    <X size={12} strokeWidth={2.5} /> Declined Split and Collect
                                                </span>
                                                <h3 style={{ margin: '0.5rem 0 0.35rem 0', fontSize: '1.5rem', fontWeight: '900', color: '#0F172A' }}>
                                                    {activeSplit.title}
                                                </h3>
                                                {activeSplit.description && (
                                                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748B' }}>
                                                        {activeSplit.description}
                                                    </p>
                                                )}
                                            </div>

                                            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748B', maxWidth: '420px', lineHeight: 1.5 }}>
                                                You declined this Split and Collect invitation. It remains visible in your collection so you can re-join anytime.
                                            </p>

                                            <button
                                                onClick={() => handleRespondInvite(activeSplit.id, 'accepted')}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '6px',
                                                    padding: '0.75rem 1.5rem',
                                                    borderRadius: '14px',
                                                    background: '#1B6B3A',
                                                    color: 'white',
                                                    border: 'none',
                                                    fontWeight: '850',
                                                    fontSize: '0.85rem',
                                                    cursor: 'pointer',
                                                    boxShadow: '0 4px 12px rgba(27, 107, 58, 0.25)'
                                                }}
                                            >
                                                <Check size={16} strokeWidth={3} /> Re-join Split and Collect
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{
                                            background: 'white',
                                            borderRadius: '24px',
                                            border: '2px solid #FCD34D',
                                            padding: '2.5rem 2rem',
                                            boxShadow: '0 12px 32px rgba(245, 158, 11, 0.12)',
                                            textAlign: 'center',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '1.25rem'
                                        }}>
                                            <div style={{
                                                width: '64px',
                                                height: '64px',
                                                borderRadius: '20px',
                                                background: '#FEF3C7',
                                                border: '2px solid #FDE68A',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: '#D97706'
                                            }}>
                                                <Mail size={32} />
                                            </div>

                                            <div>
                                                <span style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '5px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: '850',
                                                    textTransform: 'uppercase',
                                                    background: '#FEF3C7',
                                                    color: '#B45309',
                                                    border: '1px solid #FCD34D',
                                                    padding: '3px 10px',
                                                    borderRadius: '9999px',
                                                    marginBottom: '0.75rem'
                                                }}>
                                                    <Clock size={12} /> Invitation Pending
                                                </span>
                                                <h3 style={{ margin: '0.5rem 0 0.35rem 0', fontSize: '1.5rem', fontWeight: '900', color: '#0F172A' }}>
                                                    {activeSplit.title}
                                                </h3>
                                                {activeSplit.description && (
                                                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748B' }}>
                                                        {activeSplit.description}
                                                    </p>
                                                )}
                                            </div>

                                            <div style={{
                                                background: '#F8FAFC',
                                                border: '1px solid #E2E8F0',
                                                borderRadius: '16px',
                                                padding: '1.1rem 1.25rem',
                                                width: '100%',
                                                maxWidth: '460px',
                                                textAlign: 'left',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.5rem'
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <span style={{ fontSize: '0.75rem', fontWeight: '750', color: '#64748B' }}>Designated Role</span>
                                                    <span style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                        fontSize: '0.72rem',
                                                        fontWeight: '850',
                                                        padding: '2px 8px',
                                                        borderRadius: '6px',
                                                        background: currentUserRole === 'editor' ? '#EFF6FF' : '#FFFBEB',
                                                        color: currentUserRole === 'editor' ? '#2563EB' : '#D97706',
                                                        border: currentUserRole === 'editor' ? '1px solid #BFDBFE' : '1px solid #FDE68A'
                                                    }}>
                                                        {currentUserRole === 'editor' ? (
                                                            <><Pencil size={11} strokeWidth={2.5} /> Edit Access</>
                                                        ) : (
                                                            <><Eye size={11} strokeWidth={2.5} /> View Only</>
                                                        )}
                                                    </span>
                                                </div>
                                                <p style={{ margin: 0, fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                                                    {currentUserRole === 'editor' 
                                                        ? 'With Edit Access, you will be able to record new expenses, view participants and balances once you accept.'
                                                        : 'With View-Only Access, you can view expenses and balance calculations once you accept.'}
                                                </p>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#92400E', fontSize: '0.82rem', fontWeight: '700' }}>
                                                <Lock size={15} />
                                                <span>You must accept or decline the invite to enter into this split.</span>
                                            </div>

                                            <div style={{ display: 'flex', gap: '0.75rem', width: '100%', maxWidth: '380px' }}>
                                                <button
                                                    onClick={() => handleRespondInvite(activeSplit.id, 'accepted')}
                                                    style={{
                                                        flex: 1,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '6px',
                                                        padding: '0.75rem 1.25rem',
                                                        borderRadius: '14px',
                                                        background: '#1B6B3A',
                                                        color: 'white',
                                                        border: 'none',
                                                        fontWeight: '850',
                                                        fontSize: '0.85rem',
                                                        cursor: 'pointer',
                                                        boxShadow: '0 4px 12px rgba(27, 107, 58, 0.25)'
                                                    }}
                                                >
                                                    <Check size={16} strokeWidth={3} /> Accept & Join Split
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        handleRespondInvite(activeSplit.id, 'rejected');
                                                        setSelectedSplitId(null);
                                                    }}
                                                    style={{
                                                        padding: '0.75rem 1.25rem',
                                                        borderRadius: '14px',
                                                        background: 'white',
                                                        color: '#DC2626',
                                                        border: '1.5px solid #FCA5A5',
                                                        fontWeight: '800',
                                                        fontSize: '0.85rem',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    Decline
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div id="split-print-area">
                                    {/* Back and Action Panel */}
                                    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                        <button 
                                            onClick={() => setSelectedSplitId(null)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '6px', border: 'none', background: 'transparent', color: '#064E3B', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', padding: 0 }}
                                        >
                                            <ChevronLeft size={18} strokeWidth={2.5} /> Back to all tickets
                                        </button>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                            {isSplitAdmin && (
                                                <button 
                                                    onClick={() => {
                                                        setInviteMemberEmail('');
                                                        setInviteMemberName('');
                                                        setInviteMemberRole('viewer');
                                                        setInviteError('');
                                                        setIsInviteModalOpen(true);
                                                    }}
                                                    style={{ 
                                                        display: 'flex', alignItems: 'center', gap: '0.4rem', 
                                                        padding: '0.6rem 1.1rem', borderRadius: '12px', 
                                                        background: '#ECFDF5', color: '#065F46', border: '1.5px solid #A7F3D0', 
                                                        fontWeight: '850', fontSize: '0.82rem', cursor: 'pointer',
                                                        boxShadow: '0 2px 6px rgba(6, 78, 59, 0.06)'
                                                    }}
                                                >
                                                    <UserPlus size={15} />
                                                    + Invite Member
                                                </button>
                                            )}

                                            {canRecordExpense ? (
                                                <button 
                                                    onClick={openAddExpenseModal}
                                                    style={{ 
                                                        display: 'flex', alignItems: 'center', gap: '0.4rem', 
                                                        padding: '0.6rem 1.15rem', borderRadius: '12px', 
                                                        background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', 
                                                        fontWeight: '850', fontSize: '0.82rem', cursor: 'pointer',
                                                        boxShadow: '0 4px 12px rgba(27, 107, 58, 0.15)'
                                                    }}
                                                >
                                                    <Plus size={16} strokeWidth={3} />
                                                    Add Expense
                                                </button>
                                            ) : (
                                                <button 
                                                    type="button"
                                                    onClick={() => alert('You have View-Only access to this split. Only the Admin and members with Edit Access can record expenses.')}
                                                    style={{ 
                                                        display: 'flex', alignItems: 'center', gap: '0.4rem', 
                                                        padding: '0.6rem 1.15rem', borderRadius: '12px', 
                                                        background: '#F1F5F9', color: '#64748B', border: '1.5px solid #CBD5E1', 
                                                        fontWeight: '850', fontSize: '0.82rem', cursor: 'not-allowed'
                                                    }}
                                                    title="View-Only Access: Only Admin and Editors can record expenses"
                                                >
                                                    <Lock size={15} />
                                                    View-Only Mode
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Toast Notification Banner */}
                                    {inviteSuccessToast && (
                                        <div style={{ background: '#ECFDF5', border: '1.5px solid #34D399', borderRadius: '14px', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#065F46', fontWeight: '800', fontSize: '0.82rem' }}>
                                            <Check size={16} strokeWidth={3} />
                                            <span>{inviteSuccessToast}</span>
                                        </div>
                                    )}

                                    {/* Split Banner Header */}
                                    <div style={{ background: 'white', borderRadius: '24px', border: '1.5px solid #E2E8F0', padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', overflow: 'hidden' }}>
                                        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
                                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                                                <span style={{ fontSize: '0.62rem', color: '#1B6B3A', fontWeight: '850', textTransform: 'uppercase', background: '#ECFDF5', padding: '2px 8px', borderRadius: '6px', border: '1px solid #D1FAE5' }}>
                                                    {activeSplit.currency} Group
                                                </span>
                                                {isSplitAdmin ? (
                                                    <span style={{ fontSize: '0.62rem', color: '#7C3AED', fontWeight: '850', textTransform: 'uppercase', background: '#F5F3FF', padding: '2px 8px', borderRadius: '6px', border: '1px solid #DDD6FE', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Crown size={11} strokeWidth={2.5} /> {(activeSplit.user_id && user?.id && String(activeSplit.user_id) === String(user.id)) || (activeSplit.creator_email && currentUserEmail === activeSplit.creator_email.toLowerCase()) ? 'Creator & Admin' : 'Admin'}
                                                    </span>
                                                ) : currentUserRole === 'editor' ? (
                                                    <span style={{ fontSize: '0.62rem', color: '#2563EB', fontWeight: '850', textTransform: 'uppercase', background: '#EFF6FF', padding: '2px 8px', borderRadius: '6px', border: '1px solid #BFDBFE', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Pencil size={11} strokeWidth={2.5} /> Edit Access (Can Record)
                                                    </span>
                                                ) : (
                                                    <span style={{ fontSize: '0.62rem', color: '#D97706', fontWeight: '850', textTransform: 'uppercase', background: '#FFFBEB', padding: '2px 8px', borderRadius: '6px', border: '1px solid #FDE68A', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Eye size={11} strokeWidth={2.5} /> View Only Mode
                                                    </span>
                                                )}
                                                {currentUserStatus === 'pending' && (
                                                    <span style={{ fontSize: '0.62rem', color: '#DC2626', fontWeight: '850', textTransform: 'uppercase', background: '#FEF2F2', padding: '2px 8px', borderRadius: '6px', border: '1px solid #FECACA', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Clock size={10} /> Pending Acceptance
                                                    </span>
                                                )}
                                            </div>
                                            <h2 style={{ margin: '0.35rem 0 0.15rem 0', fontSize: '1.4rem', fontWeight: '900', color: '#0F172A', overflowWrap: 'anywhere', wordBreak: 'break-word', lineHeight: 1.25 }}>{activeSplit.title}</h2>
                                            <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', fontWeight: '500', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{activeSplit.description}</p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexShrink: 0 }}>
                                            <div style={{ textAlign: 'right' }}>
                                                <span style={{ display: 'block', fontSize: '0.6rem', color: '#64748B', fontWeight: '850', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Group Outlay</span>
                                                <span style={{ fontSize: '1.5rem', fontWeight: '950', color: '#064E3B', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                                                    {activeSplit.currencySymbol}{calculatedBalances.totalSpent.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                            {/* ── 2-COLUMN SPLIT LAYOUT ── */}
                            {(() => {
                                const allExpenses = activeSplit.expenses || [];
                                const groupPrimaryExpenses = allExpenses.filter(item => isPrimaryExpense(item));
                                const splitSettlements = allExpenses.filter(item => !isPrimaryExpense(item));
                                const totalSettledAmount = splitSettlements.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
                                const currSym = activeSplit.currencySymbol || '₹';

                                return (
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mt-6">
                                        {/* ── Left Column (lg:col-span-6): LOGGED EXPENSES ── */}
                                        <div className="lg:col-span-6">
                            {/* Sessions Content: Each primary expense creates its own self-contained session section */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                
                                {/* Top Action Bar */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '900', color: '#1E293B', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                            Logged Expenses
                                        </h3>
                                        <span style={{ 
                                            fontSize: '0.7rem', 
                                            fontWeight: '750', 
                                            background: '#F1F5F9', 
                                            color: '#475569', 
                                            padding: '2px 8px', 
                                            borderRadius: '9999px',
                                            border: '1px solid #E2E8F0'
                                        }}>
                                            {(activeSplit.expenses || []).filter(item => isPrimaryExpense(item)).length} {((activeSplit.expenses || []).filter(item => isPrimaryExpense(item)).length === 1) ? 'Session' : 'Sessions'}
                                        </span>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        {/* Search Toggle */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                            <AnimatePresence>
                                                {showDetailSearch && (
                                                    <Motion.input
                                                        initial={{ width: 0, opacity: 0 }}
                                                        animate={{ width: 150, opacity: 1 }}
                                                        exit={{ width: 0, opacity: 0 }}
                                                        type="text"
                                                        placeholder="Search expenses..."
                                                        value={detailSearchQuery}
                                                        onChange={(e) => setDetailSearchQuery(e.target.value)}
                                                        style={{
                                                            padding: '0.35rem 0.65rem',
                                                            borderRadius: '8px',
                                                            border: '1px solid #CBD5E1',
                                                            fontSize: '0.75rem',
                                                            outline: 'none',
                                                            fontWeight: '600'
                                                        }}
                                                    />
                                                )}
                                            </AnimatePresence>
                                            <button 
                                                onClick={() => {
                                                    setShowDetailSearch(!showDetailSearch);
                                                    if (showDetailSearch) setDetailSearchQuery('');
                                                }}
                                                title="Search expenses"
                                                style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                            >
                                                <Search size={14} />
                                            </button>
                                        </div>

                                        {/* Share Icon */}
                                        <button 
                                            onClick={handleShareGroup}
                                            title="Share Split Summary"
                                            style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Share2 size={14} />
                                        </button>

                                        {/* PDF Download Icon */}
                                        <button 
                                            onClick={handleDownloadPDF}
                                            title="Download Statement (PDF)"
                                            style={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                        >
                                            <Download size={14} />
                                        </button>
                                    </div>
                                </div>
                                
                                {(() => {
                                    // Separate primary expenses and settlements
                                    const allItems = activeSplit.expenses || [];
                                    const primaryExpenses = allItems.filter(item => isPrimaryExpense(item));
                                    const settlements = allItems.filter(item => !isPrimaryExpense(item));

                                    // Filter primary expenses by search query (or if any of its linked settlements match)
                                    const filteredPrimaryExpenses = primaryExpenses.filter(e => {
                                        if (!detailSearchQuery.trim()) return true;
                                        const term = detailSearchQuery.toLowerCase().trim();
                                        const matchesExp = e.title.toLowerCase().includes(term) ||
                                               e.paidBy.toLowerCase().includes(term) ||
                                               String(e.amount).includes(term) ||
                                               (e.attachment || '').toLowerCase().includes(term);
                                        if (matchesExp) return true;
                                        return settlements.some(s => isSettlementLinkedToExpense(s, e, primaryExpenses) && (
                                            s.title.toLowerCase().includes(term) ||
                                            s.paidBy.toLowerCase().includes(term) ||
                                            String(s.amount).includes(term)
                                        ));
                                    });

                                    // Settlements not linked to any primary expense
                                    const generalSettlements = settlements.filter(s => {
                                        const isLinked = primaryExpenses.some(exp => isSettlementLinkedToExpense(s, exp, primaryExpenses));
                                        if (isLinked) return false;
                                        if (!detailSearchQuery.trim()) return true;
                                        const term = detailSearchQuery.toLowerCase().trim();
                                        return s.title.toLowerCase().includes(term) ||
                                               s.paidBy.toLowerCase().includes(term) ||
                                               String(s.amount).includes(term);
                                    });

                                    const hasItems = filteredPrimaryExpenses.length > 0 || generalSettlements.length > 0;

                                    if (!hasItems) {
                                        return (
                                            <div style={{ border: '2px dashed #E2E8F0', borderRadius: '24px', background: 'white', padding: '3.5rem 2rem', textAlign: 'center' }}>
                                                <Receipt size={36} style={{ color: '#CBD5E1', marginBottom: '0.75rem' }} />
                                                <h4 style={{ fontSize: '0.95rem', fontWeight: '850', color: '#334155', margin: '0 0 0.15rem 0' }}>No Expenses Found</h4>
                                                <p style={{ fontSize: '0.8rem', color: '#64748B', maxWidth: '280px', margin: '0 auto' }}>
                                                    {activeSplit.expenses.length === 0 
                                                        ? 'Click "+ Add Expense" to record dinners, travel costs, or team bills in this split ticket.'
                                                        : `No expenses match your search query "${detailSearchQuery}".`
                                                    }
                                                </p>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                            {/* Primary Expenses: Each in its own self-contained session section */}
                                            {filteredPrimaryExpenses.map(e => {
                                                // Determine split type badge
                                                const splitBadgeText = e.splitType && !e.splitType.toLowerCase().includes('equal') ? 'Custom Split' : 'Equal Split';
                                                const badgeStyle = splitBadgeText === 'Equal Split'
                                                    ? { bg: '#EFF6FF', color: '#2563EB', border: '#BFDBFE' }
                                                    : { bg: '#F5F3FF', color: '#7C3AED', border: '#DDD6FE' };

                                                const linkedSettlements = settlements.filter(s => isSettlementLinkedToExpense(s, e, primaryExpenses));
                                                const sessionBalances = calculateSessionBalances(e, linkedSettlements, activeSplit.participants);
                                                const isExpanded = expandedExpenseIds.includes(e.id);

                                                return (
                                                    <div 
                                                        key={e.id} 
                                                        className="bg-white border rounded-3xl p-6 shadow-sm mb-6 transition-all duration-200 hover:shadow-md"
                                                        style={{
                                                            background: '#FFFFFF',
                                                            borderRadius: '24px',
                                                            border: '1px solid #E2E8F0',
                                                            padding: '1.5rem',
                                                            marginBottom: '1.5rem',
                                                            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)'
                                                        }}
                                                    >
                                                        {/* Header Card (Clickable Row to Toggle) */}
                                                        <div
                                                            onClick={() => toggleExpenseExpand(e.id)}
                                                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', cursor: 'pointer' }}
                                                        >
                                                            {/* Left: Toggle Chevron, Receipt Icon & Content */}
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', flex: 1, minWidth: '240px' }}>
                                                                {/* Dropdown Chevron Button */}
                                                                <button
                                                                    type="button"
                                                                    onClick={(ev) => {
                                                                        ev.stopPropagation();
                                                                        toggleExpenseExpand(e.id);
                                                                    }}
                                                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                                                                    style={{
                                                                        width: '28px',
                                                                        height: '28px',
                                                                        borderRadius: '8px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        color: '#94A3B8',
                                                                        border: 'none',
                                                                        background: 'transparent',
                                                                        cursor: 'pointer',
                                                                        flexShrink: 0,
                                                                        transition: 'all 0.15s'
                                                                    }}
                                                                    title={isExpanded ? 'Collapse session' : 'Expand session'}
                                                                    onMouseOver={(ev) => {
                                                                        ev.currentTarget.style.color = '#334155';
                                                                        ev.currentTarget.style.background = '#F1F5F9';
                                                                    }}
                                                                    onMouseOut={(ev) => {
                                                                        ev.currentTarget.style.color = '#94A3B8';
                                                                        ev.currentTarget.style.background = 'transparent';
                                                                    }}
                                                                >
                                                                    <ChevronDown
                                                                        size={16}
                                                                        strokeWidth={2.5}
                                                                        style={{
                                                                            transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
                                                                            transition: 'transform 0.2s ease-in-out'
                                                                        }}
                                                                    />
                                                                </button>

                                                                <div
                                                                    style={{ 
                                                                        width: '42px', 
                                                                        height: '42px', 
                                                                        borderRadius: '12px', 
                                                                        background: '#F8FAFC', 
                                                                        color: '#475569', 
                                                                        border: '1px solid #E2E8F0',
                                                                        display: 'flex', 
                                                                        alignItems: 'center', 
                                                                        justifyContent: 'center', 
                                                                        flexShrink: 0 
                                                                    }}
                                                                >
                                                                    <Receipt size={20} />
                                                                </div>

                                                                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                                        <h4 
                                                                            style={{ 
                                                                                margin: 0, 
                                                                                fontSize: '1rem', 
                                                                                fontWeight: '800', 
                                                                                color: '#0F172A',
                                                                                letterSpacing: '-0.01em',
                                                                                overflowWrap: 'anywhere',
                                                                                wordBreak: 'break-word'
                                                                            }}
                                                                        >
                                                                            {e.title}
                                                                        </h4>

                                                                        <span 
                                                                            style={{
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                                padding: '2px 8px',
                                                                                borderRadius: '9999px',
                                                                                fontSize: '0.68rem',
                                                                                fontWeight: '750',
                                                                                background: badgeStyle.bg,
                                                                                color: badgeStyle.color,
                                                                                border: `1px solid ${badgeStyle.border}`
                                                                            }}
                                                                        >
                                                                            {splitBadgeText}
                                                                        </span>
                                                                    </div>

                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                                        <span style={{ fontSize: '0.75rem', fontWeight: '500', color: '#64748B' }}>
                                                                            Paid by <strong style={{ color: '#1E293B', fontWeight: '750' }}>{formatDisplayName(e.paidBy)}</strong>
                                                                        </span>
                                                                        
                                                                        <span style={{ width: '3px', height: '3px', borderRadius: '50%', background: '#CBD5E1' }} />
                                                                        
                                                                        <span 
                                                                            style={{ 
                                                                                display: 'inline-flex', 
                                                                                alignItems: 'center', 
                                                                                gap: '4px',
                                                                                fontSize: '0.7rem', 
                                                                                fontWeight: '600', 
                                                                                color: '#64748B',
                                                                                background: '#F8FAFC',
                                                                                border: '1px solid #E2E8F0',
                                                                                padding: '1px 7px',
                                                                                borderRadius: '6px'
                                                                            }}
                                                                        >
                                                                            <Calendar size={11} style={{ color: '#94A3B8' }} /> {e.date}
                                                                        </span>

                                                                        {(e.attachment || e.documentUrl) && (
                                                                            <>
                                                                                <span style={{ width: '3px', height: '3px', borderRadius: '50%', background: '#CBD5E1' }} />
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(ev) => {
                                                                                        ev.stopPropagation();
                                                                                        const targetDoc = e.documentUrl || e.attachment;
                                                                                        const resolvedUrl = resolveFileUrl(targetDoc);
                                                                                        const cleanName = e.documentName || (e.attachment ? e.attachment.split('/').pop().replace(/^\d+_/, '') : 'Document');
                                                                                        setPreviewAttachment({
                                                                                            url: resolvedUrl,
                                                                                            name: cleanName
                                                                                        });
                                                                                    }}
                                                                                    style={{
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '4px',
                                                                                        background: '#EFF6FF',
                                                                                        color: '#2563EB',
                                                                                        border: '1px solid #BFDBFE',
                                                                                        padding: '1px 8px',
                                                                                        borderRadius: '6px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '750',
                                                                                        cursor: 'pointer',
                                                                                        maxWidth: '160px',
                                                                                        transition: 'all 0.15s'
                                                                                    }}
                                                                                    title="Click to view attachment inline"
                                                                                    onMouseOver={(ev) => ev.currentTarget.style.background = '#DBEAFE'}
                                                                                    onMouseOut={(ev) => ev.currentTarget.style.background = '#EFF6FF'}
                                                                                >
                                                                                    <FileText size={11} style={{ flexShrink: 0 }} />
                                                                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                                        {e.documentName || (e.attachment ? e.attachment.split('/').pop().replace(/^\d+_/, '') : 'Attachment')}
                                                                                    </span>
                                                                                </button>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Right: Amount & Actions */}
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', flexShrink: 0 }}>
                                                                <div style={{ textAlign: 'right' }}>
                                                                    <span 
                                                                        style={{ 
                                                                            fontSize: '1.2rem', 
                                                                            fontWeight: '900', 
                                                                            color: '#0F172A',
                                                                            letterSpacing: '-0.02em',
                                                                            display: 'block'
                                                                        }}
                                                                    >
                                                                        {activeSplit.currencySymbol || '₹'}{(parseFloat(e.amount) || 0).toLocaleString()}
                                                                    </span>
                                                                </div>

                                                                {canRecordExpense && (
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                                                        <button 
                                                                            type="button"
                                                                            onClick={(ev) => {
                                                                                ev.stopPropagation();
                                                                                openEditExpenseModal(e);
                                                                            }}
                                                                            title="Edit Expense"
                                                                            style={{ 
                                                                                background: 'transparent', 
                                                                                border: 'none', 
                                                                                color: '#94A3B8', 
                                                                                cursor: 'pointer', 
                                                                                padding: '6px', 
                                                                                borderRadius: '8px',
                                                                                display: 'flex', 
                                                                                alignItems: 'center', 
                                                                                justifyContent: 'center',
                                                                                transition: 'all 0.15s'
                                                                            }}
                                                                            onMouseOver={(ev) => {
                                                                                ev.currentTarget.style.color = '#16A34A';
                                                                                ev.currentTarget.style.background = '#F0FDF4';
                                                                            }}
                                                                            onMouseOut={(ev) => {
                                                                                ev.currentTarget.style.color = '#94A3B8';
                                                                                ev.currentTarget.style.background = 'transparent';
                                                                            }}
                                                                        >
                                                                            <Pencil size={14} />
                                                                        </button>
                                                                        <button 
                                                                            type="button"
                                                                            onClick={(ev) => {
                                                                                ev.stopPropagation();
                                                                                handleDeleteExpense(e.id);
                                                                            }}
                                                                            title="Delete Expense"
                                                                            style={{ 
                                                                                background: 'transparent', 
                                                                                border: 'none', 
                                                                                color: '#94A3B8', 
                                                                                cursor: 'pointer', 
                                                                                padding: '6px', 
                                                                                borderRadius: '8px',
                                                                                display: 'flex', 
                                                                                alignItems: 'center', 
                                                                                justifyContent: 'center',
                                                                                transition: 'all 0.15s'
                                                                            }}
                                                                            onMouseOver={(ev) => {
                                                                                ev.currentTarget.style.color = '#EF4444';
                                                                                ev.currentTarget.style.background = '#FEF2F2';
                                                                            }}
                                                                            onMouseOut={(ev) => {
                                                                                ev.currentTarget.style.color = '#94A3B8';
                                                                                ev.currentTarget.style.background = 'transparent';
                                                                            }}
                                                                        >
                                                                            <X size={16} />
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Sub-Grid (2 Columns) - Collapsible Accordion Content */}
                                                        {isExpanded && (
                                                            <div
                                                                style={{
                                                                    display: 'grid',
                                                                    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                                                                    gap: '1.25rem',
                                                                    marginTop: '1.25rem',
                                                                    paddingTop: '1.25rem',
                                                                    borderTop: '1px solid #F1F5F9',
                                                                    alignItems: 'start'
                                                                }}
                                                            >
                                                                {/* Left Column: Balances & Simplified Debts */}
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                                    {/* 1. INDIVIDUAL BALANCES card */}
                                                                    <div style={{ background: '#F8FAFC', borderRadius: '18px', border: '1px solid #E2E8F0', padding: '1.15rem' }}>
                                                                        <h5 style={{ margin: '0 0 0.75rem 0', fontSize: '0.75rem', fontWeight: '900', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                                            Individual Balances
                                                                        </h5>

                                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                                                            {activeSplit.participants.map(m => {
                                                                                const bal = sessionBalances.members[m] || 0;
                                                                                return (
                                                                                    <div key={m} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                                        <span style={{ fontWeight: '750', color: '#334155', fontSize: '0.82rem' }}>{m}</span>
                                                                                        <span style={{
                                                                                            fontWeight: '900',
                                                                                            fontSize: '0.82rem',
                                                                                            color: bal > 0.01 ? '#059669' : bal < -0.01 ? '#DC2626' : '#64748B'
                                                                                        }}>
                                                                                            {bal > 0.01 ? '+' : ''}{activeSplit.currencySymbol || '₹'}{bal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                                        </span>
                                                                                    </div>
                                                                                );
                                                                            })}
                                                                        </div>
                                                                    </div>

                                                                    {/* 2. SIMPLIFIED DEBTS dark box */}
                                                                    <div style={{ background: '#0F172A', borderRadius: '18px', padding: '1.15rem', color: 'white', boxShadow: '0 8px 18px rgba(15,23,42,0.12)' }}>
                                                                        <h5 style={{ margin: '0 0 0.85rem 0', fontSize: '0.75rem', fontWeight: '900', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                                            Simplified Debts
                                                                        </h5>

                                                                        {sessionBalances.debts.length === 0 ? (
                                                                            <div style={{ textAlign: 'center', padding: '0.75rem 0' }}>
                                                                                <Check size={22} color="#34D399" style={{ marginBottom: '0.35rem' }} />
                                                                                <p style={{ margin: 0, fontSize: '0.78rem', color: '#94A3B8', fontWeight: '600' }}>All accounts completely settled!</p>
                                                                            </div>
                                                                        ) : (
                                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                                                {sessionBalances.debts.map((d, dIdx) => (
                                                                                    <div
                                                                                        key={dIdx}
                                                                                        style={{
                                                                                            background: 'rgba(255,255,255,0.04)',
                                                                                            padding: '0.7rem 0.85rem',
                                                                                            borderRadius: '12px',
                                                                                            border: '1px solid rgba(255,255,255,0.07)',
                                                                                            display: 'flex',
                                                                                            justifyContent: 'space-between',
                                                                                            alignItems: 'center',
                                                                                            gap: '0.5rem',
                                                                                            flexWrap: 'wrap'
                                                                                        }}
                                                                                    >
                                                                                        <div>
                                                                                            <div style={{ fontSize: '0.78rem', fontWeight: '750', color: '#F8FAFC' }}>
                                                                                                {d.from} owes {d.to}
                                                                                            </div>
                                                                                            <div style={{ fontSize: '0.95rem', fontWeight: '950', color: '#38BDF8', marginTop: '1px' }}>
                                                                                                {activeSplit.currencySymbol || '₹'}{d.amount.toLocaleString()}
                                                                                            </div>
                                                                                        </div>
                                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => openCustomPayModal(d)}
                                                                                                style={{
                                                                                                    border: '1px solid rgba(255,255,255,0.18)',
                                                                                                    background: 'rgba(255,255,255,0.08)',
                                                                                                    color: '#F8FAFC',
                                                                                                    padding: '0.35rem 0.65rem',
                                                                                                    borderRadius: '8px',
                                                                                                    fontWeight: '800',
                                                                                                    fontSize: '0.7rem',
                                                                                                    cursor: 'pointer',
                                                                                                    transition: 'all 0.15s'
                                                                                                }}
                                                                                                onMouseOver={(ev) => ev.currentTarget.style.background = 'rgba(255,255,255,0.16)'}
                                                                                                onMouseOut={(ev) => ev.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                                                                                            >
                                                                                                Custom Pay
                                                                                            </button>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleSettleDebt(d)}
                                                                                                style={{
                                                                                                    border: 'none',
                                                                                                    background: '#34D399',
                                                                                                    color: '#064E3B',
                                                                                                    padding: '0.35rem 0.65rem',
                                                                                                    borderRadius: '8px',
                                                                                                    fontWeight: '900',
                                                                                                    fontSize: '0.7rem',
                                                                                                    cursor: 'pointer',
                                                                                                    boxShadow: '0 4px 10px rgba(52, 211, 153, 0.2)'
                                                                                                }}
                                                                                            >
                                                                                                Settle
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {/* Right Column: List of Settlement Cards linked to this specific expense */}
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.15rem' }}>
                                                                        <span style={{ fontSize: '0.75rem', fontWeight: '850', color: '#059669', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                                            <Check size={14} strokeWidth={2.5} /> Settlements ({linkedSettlements.length})
                                                                        </span>
                                                                        <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#059669' }}>
                                                                            Settled: {activeSplit.currencySymbol || '₹'}{linkedSettlements.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0).toLocaleString()}
                                                                        </span>
                                                                    </div>

                                                                    {linkedSettlements.length === 0 ? (
                                                                        <div style={{
                                                                            background: '#F8FAFC',
                                                                            border: '1.5px dashed #E2E8F0',
                                                                            borderRadius: '18px',
                                                                            padding: '2rem 1.25rem',
                                                                            textAlign: 'center',
                                                                            display: 'flex',
                                                                            flexDirection: 'column',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center'
                                                                        }}>
                                                                            <Check size={24} style={{ color: '#CBD5E1', marginBottom: '0.5rem' }} />
                                                                            <div style={{ fontSize: '0.82rem', fontWeight: '750', color: '#64748B' }}>No settlements yet</div>
                                                                            <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: '2px' }}>Settling dues will record payment receipts here.</div>
                                                                        </div>
                                                                    ) : (
                                                                        linkedSettlements.map(s => (
                                                                            <div
                                                                                key={s.id}
                                                                                style={{
                                                                                    background: '#F0FDF4',
                                                                                    border: '1px solid #BBF7D0',
                                                                                    borderRadius: '16px',
                                                                                    padding: '0.75rem 1rem',
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    justifyContent: 'space-between',
                                                                                    gap: '0.75rem'
                                                                                }}
                                                                            >
                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                                                    <div style={{
                                                                                        width: '32px',
                                                                                        height: '32px',
                                                                                        borderRadius: '10px',
                                                                                        background: '#DCFCE7',
                                                                                        color: '#059669',
                                                                                        border: '1px solid #86EFAC',
                                                                                        display: 'flex',
                                                                                        alignItems: 'center',
                                                                                        justifyContent: 'center',
                                                                                        flexShrink: 0
                                                                                    }}>
                                                                                        <Check size={16} strokeWidth={2.5} />
                                                                                    </div>
                                                                                    <div style={{ minWidth: 0 }}>
                                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                                                                            <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#065F46', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                                                {s.title}
                                                                                            </span>
                                                                                            <span style={{
                                                                                                display: 'inline-flex',
                                                                                                alignItems: 'center',
                                                                                                padding: '1px 6px',
                                                                                                borderRadius: '9999px',
                                                                                                fontSize: '0.62rem',
                                                                                                fontWeight: '750',
                                                                                                background: '#DCFCE7',
                                                                                                color: '#059669',
                                                                                                border: '1px solid #86EFAC'
                                                                                            }}>
                                                                                                Settlement
                                                                                            </span>
                                                                                        </div>
                                                                                        <div style={{ fontSize: '0.7rem', color: '#16A34A', fontWeight: '600', marginTop: '1px' }}>
                                                                                            Paid by <strong style={{ color: '#065F46' }}>{s.paidBy}</strong> • {s.date}
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                                                                                    <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#059669' }}>
                                                                                        +{activeSplit.currencySymbol || '₹'}{(parseFloat(s.amount) || 0).toLocaleString()}
                                                                                    </span>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => handleDeleteExpense(s.id)}
                                                                                        title="Delete Settlement"
                                                                                        style={{
                                                                                            background: 'transparent',
                                                                                            border: 'none',
                                                                                            color: '#94A3B8',
                                                                                            cursor: 'pointer',
                                                                                            padding: '4px',
                                                                                            borderRadius: '6px',
                                                                                            display: 'flex',
                                                                                            alignItems: 'center',
                                                                                            justifyContent: 'center',
                                                                                            transition: 'all 0.15s'
                                                                                        }}
                                                                                        onMouseOver={(ev) => ev.currentTarget.style.color = '#EF4444'}
                                                                                        onMouseOut={(ev) => ev.currentTarget.style.color = '#94A3B8'}
                                                                                    >
                                                                                        <X size={15} />
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        ))
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            {/* Unlinked / General Settlements Card (if any) */}
                                            {generalSettlements.length > 0 && (
                                                <div 
                                                    className="bg-white border rounded-3xl p-6 shadow-sm mb-6"
                                                    style={{
                                                        background: '#FFFFFF',
                                                        borderRadius: '24px',
                                                        border: '1px solid #E2E8F0',
                                                        padding: '1.5rem',
                                                        marginBottom: '1.5rem',
                                                        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.85rem' }}>
                                                        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                            <Check size={18} strokeWidth={2.5} />
                                                        </div>
                                                        <div>
                                                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '800', color: '#065F46' }}>Other Settlements</h4>
                                                            <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748B' }}>Direct or group debt settlements</p>
                                                        </div>
                                                    </div>

                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                                        {generalSettlements.map(s => (
                                                            <div 
                                                                key={s.id}
                                                                style={{
                                                                    background: '#F0FDF4',
                                                                    border: '1px solid #BBF7D0',
                                                                    borderRadius: '16px',
                                                                    padding: '0.75rem 1rem',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    gap: '0.75rem'
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                                    <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#DCFCE7', color: '#059669', border: '1px solid #86EFAC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                                        <Check size={16} strokeWidth={2.5} />
                                                                    </div>
                                                                    <div style={{ minWidth: 0 }}>
                                                                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#065F46' }}>
                                                                            {s.title}
                                                                        </div>
                                                                        <div style={{ fontSize: '0.7rem', color: '#16A34A', fontWeight: '600' }}>
                                                                            Paid by <strong style={{ color: '#065F46' }}>{s.paidBy}</strong> • {s.date}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                                                                    <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#059669' }}>
                                                                        +{activeSplit.currencySymbol || '₹'}{(parseFloat(s.amount) || 0).toLocaleString()}
                                                                    </span>
                                                                    <button 
                                                                        type="button"
                                                                        onClick={() => handleDeleteExpense(s.id)}
                                                                        title="Delete Settlement"
                                                                        style={{ 
                                                                            background: 'transparent', 
                                                                            border: 'none', 
                                                                            color: '#94A3B8', 
                                                                            cursor: 'pointer', 
                                                                            padding: '4px', 
                                                                            borderRadius: '6px' 
                                                                        }}
                                                                        onMouseOver={(ev) => ev.currentTarget.style.color = '#EF4444'}
                                                                        onMouseOut={(ev) => ev.currentTarget.style.color = '#94A3B8'}
                                                                    >
                                                                        <X size={15} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                                        </div>

                                        {/* ── Right Column (lg:col-span-6 space-y-4) ── */}
                                        <div className="lg:col-span-6 space-y-4">
                                            {/* Card 1 (Top): Summary Card */}
                                            <div
                                                className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm"
                                                style={{
                                                    background: '#FFFFFF',
                                                    borderRadius: '24px',
                                                    border: '1.5px solid #E2E8F0',
                                                    padding: '1.25rem 1.5rem',
                                                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
                                                }}
                                            >
                                                {/* Summary Header Row */}
                                                <div
                                                    onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                                        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#0F172A' }}>
                                                            Members & Balances ({activeSplit.participants.length})
                                                        </h3>
                                                        <span
                                                            style={{
                                                                fontSize: '0.68rem',
                                                                fontWeight: '850',
                                                                background: '#EFF6FF',
                                                                color: '#2563EB',
                                                                border: '1px solid #BFDBFE',
                                                                padding: '2px 8px',
                                                                borderRadius: '9999px',
                                                                textTransform: 'uppercase'
                                                            }}
                                                        >
                                                            {activeSplit.currency || 'INR'}
                                                        </span>
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        {isSplitAdmin && (
                                                            <button
                                                                type="button"
                                                                onClick={(ev) => {
                                                                    ev.stopPropagation();
                                                                    setInviteMemberEmail('');
                                                                    setInviteMemberName('');
                                                                    setInviteMemberRole('viewer');
                                                                    setInviteError('');
                                                                    setIsInviteModalOpen(true);
                                                                }}
                                                                style={{
                                                                    background: '#ECFDF5',
                                                                    border: '1px solid #A7F3D0',
                                                                    color: '#065F46',
                                                                    padding: '3px 9px',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: '850',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '4px'
                                                                }}
                                                            >
                                                                <UserPlus size={12} /> + Invite
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={(ev) => {
                                                                ev.stopPropagation();
                                                                setIsSummaryExpanded(!isSummaryExpanded);
                                                            }}
                                                            style={{
                                                                background: 'transparent',
                                                                border: 'none',
                                                                color: '#64748B',
                                                                cursor: 'pointer',
                                                                padding: '4px',
                                                                borderRadius: '8px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center'
                                                            }}
                                                            title={isSummaryExpanded ? 'Collapse summary' : 'Expand summary'}
                                                        >
                                                            <ChevronDown
                                                                size={18}
                                                                strokeWidth={2.5}
                                                                style={{
                                                                    transform: isSummaryExpanded ? 'rotate(0deg)' : 'rotate(-180deg)',
                                                                    transition: 'transform 0.2s ease'
                                                                }}
                                                            />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Members List Accordion Content */}
                                                {isSummaryExpanded && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
                                                        {activeSplit.participants.map((m, mIdx) => {
                                                            const mName = getParticipantName(m);
                                                            const mEmail = getParticipantEmail(m);
                                                            const mRole = getParticipantRole(m);
                                                            const mStatus = getParticipantStatus(m);
                                                            const mIsAdmin = isParticipantAdmin(m);
                                                            const splitCreatorEmail = (activeSplit?.creator_email || '').trim().toLowerCase();
                                                            const splitCreatorName = (activeSplit?.creator_name || '').trim().toLowerCase();
                                                            const isCreatorMember = splitCreatorEmail
                                                                ? (mEmail ? mEmail.toLowerCase() === splitCreatorEmail : (mIdx === 0 && !!splitCreatorName && mName.toLowerCase() === splitCreatorName))
                                                                : (activeSplit?.user_id && user?.id
                                                                    ? (String(activeSplit.user_id) === String(user.id) ? isMe(m) : mIdx === 0)
                                                                    : mIdx === 0);

                                                            const primaryExpenses = allExpenses.filter(item => isPrimaryExpense(item));
                                                            const hasRecordedExpenses = primaryExpenses.length > 0;

                                                            // Initial Audit Totals (Primary non-settlement expenses)
                                                            const paid = primaryExpenses
                                                                .filter(e => {
                                                                    if (!e.paidBy) return false;
                                                                    const pClean = String(e.paidBy).trim().toLowerCase();
                                                                    if (mName && pClean === mName.trim().toLowerCase()) return true;
                                                                    if (mEmail && (pClean === mEmail.trim().toLowerCase() || pClean === mEmail.split('@')[0].trim().toLowerCase())) return true;
                                                                    if (isMe(m) && (pClean === 'you' || (user?.email && pClean === user.email.toLowerCase()))) return true;
                                                                    return false;
                                                                })
                                                                .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

                                                            const charged = primaryExpenses.reduce((sum, e) => {
                                                                let share = 0;
                                                                const hasShares = e.shares && typeof e.shares === 'object' && Object.keys(e.shares).length > 0;
                                                                if (hasShares) {
                                                                    const foundKey = Object.keys(e.shares).find(k => {
                                                                        const kClean = String(k).trim().toLowerCase();
                                                                        if (mName && kClean === mName.trim().toLowerCase()) return true;
                                                                        if (mEmail && (kClean === mEmail.trim().toLowerCase() || kClean === mEmail.split('@')[0].trim().toLowerCase())) return true;
                                                                        if (isMe(m) && (kClean === 'you' || (user?.email && kClean === user.email.toLowerCase()))) return true;
                                                                        return false;
                                                                    });
                                                                    if (foundKey !== undefined) {
                                                                        share = parseFloat(e.shares[foundKey]) || 0;
                                                                    } else {
                                                                        // Member was not part of this past expense (e.g. joined later) -> charge is 0
                                                                        share = 0;
                                                                    }
                                                                } else {
                                                                    const numParticipants = activeSplit.participants?.length || 1;
                                                                    share = (parseFloat(e.amount) || 0) / numParticipants;
                                                                }
                                                                return sum + share;
                                                            }, 0);

                                                            // Live Net Balance from calculatedBalances.members
                                                            const memberNetLookup = calculatedBalances.members[mName] !== undefined 
                                                                ? calculatedBalances.members[mName] 
                                                                : (mEmail && calculatedBalances.members[mEmail] !== undefined ? calculatedBalances.members[mEmail] : (paid - charged));
                                                            const rawNet = memberNetLookup !== undefined ? memberNetLookup : 0;
                                                            const isZero = Math.abs(rawNet) < 0.01;
                                                            // CRITICAL FIX: Only marked as Settled if there are recorded primary expenses AND the member has accepted AND net balance is zero!
                                                            const isSettled = hasRecordedExpenses && mStatus === 'accepted' && isZero;
                                                            const net = isZero ? 0 : rawNet;
                                                            const isPositive = net > 0.001;

                                                            return (
                                                                <div
                                                                    key={mEmail || mName || mIdx}
                                                                    style={{
                                                                        background: 'rgba(249, 250, 251, 0.7)',
                                                                        borderRadius: '16px',
                                                                        border: mStatus === 'pending' ? '1.5px dashed #F59E0B' : (mStatus === 'declined' || mStatus === 'rejected') ? '1.5px dashed #FCA5A5' : '1px solid #F1F5F9',
                                                                        padding: '0.85rem 1rem',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'space-between',
                                                                        gap: '0.75rem',
                                                                        flexWrap: 'wrap'
                                                                    }}
                                                                >
                                                                    <div style={{ flex: 1, minWidth: '180px' }}>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', minWidth: 0 }}>
                                                                            <span style={{ fontSize: '0.92rem', fontWeight: '850', color: '#1E293B', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                                                {formatDisplayName(m)}
                                                                            </span>
                                                                            {isMe(m) && (
                                                                                <span style={{ background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', fontSize: '0.62rem', fontWeight: '850', padding: '1px 6px', borderRadius: '4px' }}>
                                                                                    You
                                                                                </span>
                                                                            )}
                                                                            
                                                                            {isCreatorMember ? (
                                                                                <span style={{ background: '#047857', color: 'white', fontSize: '0.65rem', fontWeight: '850', padding: '2px 7px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                                    <Crown size={11} strokeWidth={2.5} /> Creator & Admin
                                                                                </span>
                                                                            ) : mIsAdmin ? (
                                                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                                                    {isSplitAdmin ? (
                                                                                        <>
                                                                                            <div style={{
                                                                                                display: 'inline-flex',
                                                                                                alignItems: 'center',
                                                                                                gap: '4px',
                                                                                                fontSize: '0.72rem',
                                                                                                fontWeight: '800',
                                                                                                borderRadius: '6px',
                                                                                                padding: '2px 6px',
                                                                                                border: '1px solid #A7F3D0',
                                                                                                background: '#ECFDF5',
                                                                                                color: '#047857'
                                                                                            }}>
                                                                                                <Crown size={11} strokeWidth={2.5} style={{ color: '#047857' }} />
                                                                                                <select
                                                                                                    value="admin"
                                                                                                    onChange={(e) => {
                                                                                                        const val = e.target.value;
                                                                                                        if (val === 'admin') {
                                                                                                            handleUpdateMemberRole(mEmail, 'admin', true);
                                                                                                        } else {
                                                                                                            handleUpdateMemberRole(mEmail, val, false);
                                                                                                        }
                                                                                                    }}
                                                                                                    onClick={(e) => e.stopPropagation()}
                                                                                                    style={{
                                                                                                        fontSize: '0.72rem',
                                                                                                        fontWeight: '800',
                                                                                                        border: 'none',
                                                                                                        background: 'transparent',
                                                                                                        color: '#047857',
                                                                                                        outline: 'none',
                                                                                                        cursor: 'pointer',
                                                                                                        padding: 0
                                                                                                    }}
                                                                                                    title="Change Member Access Role"
                                                                                                >
                                                                                                    <option value="admin">👑 Admin</option>
                                                                                                    <option value="editor">✏️ Edit Access</option>
                                                                                                    <option value="viewer">👁️ View Only</option>
                                                                                                </select>
                                                                                            </div>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={(e) => {
                                                                                                    e.stopPropagation();
                                                                                                    handleUpdateMemberRole(mEmail, 'editor', false);
                                                                                                }}
                                                                                                title={`Remove ${mName} from Admin position`}
                                                                                                style={{
                                                                                                    display: 'inline-flex',
                                                                                                    alignItems: 'center',
                                                                                                    gap: '3px',
                                                                                                    fontSize: '0.68rem',
                                                                                                    fontWeight: '800',
                                                                                                    background: '#FEF2F2',
                                                                                                    color: '#DC2626',
                                                                                                    border: '1px solid #FECACA',
                                                                                                    padding: '2px 7px',
                                                                                                    borderRadius: '6px',
                                                                                                    cursor: 'pointer'
                                                                                                }}
                                                                                            >
                                                                                                <X size={10} strokeWidth={2.5} />
                                                                                                <span>Remove Admin</span>
                                                                                            </button>
                                                                                        </>
                                                                                    ) : (
                                                                                        <span style={{ background: '#047857', color: 'white', fontSize: '0.65rem', fontWeight: '850', padding: '2px 7px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                                            <Crown size={11} strokeWidth={2.5} /> Admin
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            ) : (
                                                                                <>
                                                                                    {/* Role Selector for Admin or static badge */}
                                                                                    {isSplitAdmin ? (
                                                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                                                            <div style={{
                                                                                                display: 'inline-flex',
                                                                                                alignItems: 'center',
                                                                                                gap: '4px',
                                                                                                fontSize: '0.72rem',
                                                                                                fontWeight: '800',
                                                                                                borderRadius: '6px',
                                                                                                padding: '2px 6px',
                                                                                                border: mRole === 'editor' ? '1px solid #93C5FD' : '1px solid #FDE68A',
                                                                                                background: mRole === 'editor' ? '#EFF6FF' : '#FFFBEB',
                                                                                                color: mRole === 'editor' ? '#1D4ED8' : '#B45309'
                                                                                            }}>
                                                                                                {mRole === 'editor' ? (
                                                                                                    <Pencil size={11} strokeWidth={2.5} style={{ color: '#1D4ED8' }} />
                                                                                                ) : (
                                                                                                    <Eye size={11} strokeWidth={2.5} style={{ color: '#B45309' }} />
                                                                                                )}
                                                                                                <select
                                                                                                    value={mRole}
                                                                                                    onChange={(e) => {
                                                                                                        const val = e.target.value;
                                                                                                        if (val === 'admin') {
                                                                                                            handleUpdateMemberRole(mEmail, 'admin', true);
                                                                                                        } else {
                                                                                                            handleUpdateMemberRole(mEmail, val, false);
                                                                                                        }
                                                                                                    }}
                                                                                                    onClick={(e) => e.stopPropagation()}
                                                                                                    style={{
                                                                                                        fontSize: '0.72rem',
                                                                                                        fontWeight: '800',
                                                                                                        border: 'none',
                                                                                                        background: 'transparent',
                                                                                                        color: mRole === 'editor' ? '#1D4ED8' : '#B45309',
                                                                                                        outline: 'none',
                                                                                                        cursor: 'pointer',
                                                                                                        padding: 0
                                                                                                    }}
                                                                                                    title="Change Member Access Role"
                                                                                                >
                                                                                                    <option value="editor">Edit Access</option>
                                                                                                    <option value="viewer">View Only</option>
                                                                                                    <option value="admin">👑 Make Admin</option>
                                                                                                </select>
                                                                                            </div>

                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={(e) => {
                                                                                                    e.stopPropagation();
                                                                                                    handleUpdateMemberRole(mEmail, 'admin', true);
                                                                                                }}
                                                                                                title={`Make ${mName} an Admin`}
                                                                                                style={{
                                                                                                    display: 'inline-flex',
                                                                                                    alignItems: 'center',
                                                                                                    gap: '4px',
                                                                                                    fontSize: '0.68rem',
                                                                                                    fontWeight: '850',
                                                                                                    background: '#ECFDF5',
                                                                                                    color: '#047857',
                                                                                                    border: '1px solid #A7F3D0',
                                                                                                    padding: '2px 7px',
                                                                                                    borderRadius: '6px',
                                                                                                    cursor: 'pointer',
                                                                                                    transition: 'all 0.15s'
                                                                                                }}
                                                                                            >
                                                                                                <Crown size={10} strokeWidth={2.5} />
                                                                                                <span>Make Admin</span>
                                                                                            </button>
                                                                                        </div>
                                                                                    ) : (
                                                                                        <span
                                                                                            style={{
                                                                                                display: 'inline-flex',
                                                                                                alignItems: 'center',
                                                                                                gap: '4px',
                                                                                                fontSize: '0.68rem',
                                                                                                fontWeight: '800',
                                                                                                background: mRole === 'editor' ? '#EFF6FF' : '#FFFBEB',
                                                                                                color: mRole === 'editor' ? '#2563EB' : '#D97706',
                                                                                                border: mRole === 'editor' ? '1px solid #BFDBFE' : '1px solid #FDE68A',
                                                                                                padding: '2px 6px',
                                                                                                borderRadius: '6px'
                                                                                            }}
                                                                                        >
                                                                                            {mRole === 'editor' ? (
                                                                                                <><Pencil size={11} strokeWidth={2.5} /> Edit Access</>
                                                                                            ) : (
                                                                                                <><Eye size={11} strokeWidth={2.5} /> View Only</>
                                                                                            )}
                                                                                        </span>
                                                                                    )}
                                                                                </>
                                                                            )}

                                                                            {/* Status Badge */}
                                                                            {mStatus === 'pending' ? (
                                                                                <span
                                                                                    style={{
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '3px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '800',
                                                                                        background: '#FEF3C7',
                                                                                        color: '#B45309',
                                                                                        border: '1px solid #FCD34D',
                                                                                        padding: '1px 6px',
                                                                                        borderRadius: '6px'
                                                                                    }}
                                                                                >
                                                                                    <Clock size={10} /> Pending Invite
                                                                                </span>
                                                                            ) : (mStatus === 'declined' || mStatus === 'rejected') ? (
                                                                                <span
                                                                                    style={{
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '3px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '800',
                                                                                        background: '#FEE2E2',
                                                                                        color: '#DC2626',
                                                                                        border: '1px solid #FCA5A5',
                                                                                        padding: '1px 6px',
                                                                                        borderRadius: '6px'
                                                                                    }}
                                                                                >
                                                                                    <X size={10} strokeWidth={2.5} /> Declined
                                                                                </span>
                                                                            ) : (
                                                                                !mIsAdmin && (
                                                                                    <span
                                                                                        style={{
                                                                                            display: 'inline-flex',
                                                                                            alignItems: 'center',
                                                                                            gap: '2px',
                                                                                            fontSize: '0.68rem',
                                                                                            fontWeight: '750',
                                                                                            background: '#ECFDF5',
                                                                                            color: '#059669',
                                                                                            padding: '1px 6px',
                                                                                            borderRadius: '6px'
                                                                                        }}
                                                                                    >
                                                                                        <Check size={10} strokeWidth={2.5} /> Joined
                                                                                    </span>
                                                                                )
                                                                            )}

                                                                            {isSettled && (
                                                                                <span
                                                                                    style={{
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '3px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '800',
                                                                                        background: '#ECFDF5',
                                                                                        color: '#059669',
                                                                                        border: '1px solid #A7F3D0',
                                                                                        padding: '1px 6px',
                                                                                        borderRadius: '9999px'
                                                                                    }}
                                                                                >
                                                                                    <Check size={11} strokeWidth={2.5} /> Settled
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        {mEmail && (
                                                                            <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
                                                                                {mEmail}
                                                                            </div>
                                                                        )}

                                                                        {/* Admin Pending Invitation Quick Actions */}
                                                                        {isSplitAdmin && mStatus === 'pending' && (
                                                                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '6px' }}>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleAcceptOnBehalf(mEmail)}
                                                                                    style={{
                                                                                        display: 'inline-flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '3px',
                                                                                        border: 'none',
                                                                                        background: '#ECFDF5',
                                                                                        color: '#047857',
                                                                                        padding: '3px 7px',
                                                                                        borderRadius: '6px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '800',
                                                                                        cursor: 'pointer'
                                                                                    }}
                                                                                >
                                                                                    <Check size={11} strokeWidth={2.5} /> Accept on Behalf
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleResendInvite(mEmail)}
                                                                                    style={{
                                                                                        border: '1px solid #E2E8F0',
                                                                                        background: 'white',
                                                                                        color: '#475569',
                                                                                        padding: '2px 6px',
                                                                                        borderRadius: '6px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '700',
                                                                                        cursor: 'pointer'
                                                                                    }}
                                                                                >
                                                                                    Resend Invite
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleRemoveMemberFromSplit(mEmail)}
                                                                                    style={{
                                                                                        border: 'none',
                                                                                        background: '#FEF2F2',
                                                                                        color: '#DC2626',
                                                                                        padding: '3px 6px',
                                                                                        borderRadius: '6px',
                                                                                        fontSize: '0.68rem',
                                                                                        fontWeight: '750',
                                                                                        cursor: 'pointer'
                                                                                    }}
                                                                                    title="Remove member"
                                                                                >
                                                                                    Remove
                                                                                </button>
                                                                            </div>
                                                                        )}

                                                                        <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '600', marginTop: '4px' }}>
                                                                            Charged {currSym}{charged.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}, Paid {currSym}{paid.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                                                                        </div>
                                                                    </div>

                                                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                                        <span style={{
                                                                            fontSize: '1rem',
                                                                            fontWeight: '950',
                                                                            color: isZero ? '#64748B' : (isPositive ? '#059669' : '#DC2626')
                                                                        }}>
                                                                            {isZero ? `${currSym}0.00` : `${isPositive ? '+' : '-'}${currSym}${Math.abs(net).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Card 2 (Middle): SIMPLIFIED DEBTS Container */}
                                            <div 
                                                className="bg-[#0b1329] text-white rounded-3xl p-6 shadow-md"
                                                style={{
                                                    background: '#0b1329',
                                                    color: '#FFFFFF',
                                                    borderRadius: '24px',
                                                    padding: '1.5rem',
                                                    boxShadow: '0 8px 24px rgba(11, 19, 41, 0.18)'
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    <h5 
                                                        className="text-xs font-black text-slate-400 uppercase tracking-widest"
                                                        style={{ margin: 0, fontSize: '0.75rem', fontWeight: '900', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.06em' }}
                                                    >
                                                        SIMPLIFIED DEBTS
                                                    </h5>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const defaultMembers = (activeSplit?.participants || []).slice(0, 2).map(p => getParticipantName(p));
                                                            setPairForm({ name: '', handler: defaultMembers[0] || '', members: [] });
                                                            setIsPairModalOpen(true);
                                                        }}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            padding: '0.32rem 0.7rem',
                                                            borderRadius: '999px',
                                                            border: '1px solid rgba(52, 211, 153, 0.35)',
                                                            background: 'rgba(16, 185, 129, 0.14)',
                                                            color: '#34D399',
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                            cursor: 'pointer'
                                                        }}
                                                        title="Pair / Combine 2 or more people under one payment handler"
                                                    >
                                                        <Users size={12} /> Pair / Combine
                                                    </button>
                                                </div>

                                                {calculatedBalances.pairBreakdowns && calculatedBalances.pairBreakdowns.length > 0 && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.9rem' }}>
                                                        {calculatedBalances.pairBreakdowns.map(pb => (
                                                            <div
                                                                key={pb.id}
                                                                style={{
                                                                    background: 'rgba(16, 185, 129, 0.1)',
                                                                    border: '1px solid rgba(52, 211, 153, 0.28)',
                                                                    borderRadius: '14px',
                                                                    padding: '0.7rem 0.85rem',
                                                                    fontSize: '0.76rem'
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                                                                    <span style={{ fontWeight: '850', color: '#34D399' }}>
                                                                        {pb.name} • Handled by {pb.handler}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRemovePair(pb.id)}
                                                                        style={{ border: 'none', background: 'rgba(239, 68, 68, 0.2)', color: '#FCA5A5', borderRadius: '6px', padding: '2px 6px', fontSize: '0.68rem', fontWeight: '700', cursor: 'pointer' }}
                                                                    >
                                                                        Remove
                                                                    </button>
                                                                </div>
                                                                <div style={{ color: '#CBD5E1', fontSize: '0.72rem' }}>
                                                                    Members: {pb.members.join(', ')}
                                                                </div>
                                                                <div style={{ color: '#A7F3D0', fontWeight: '750', fontSize: '0.74rem', marginTop: '3px' }}>
                                                                    Equal Split ({pb.members.length} people): {activeSplit.currencySymbol}{pb.equalShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / person
                                                                    {pb.combinedNet < -0.01 && ` (each pays ${pb.handler})`}
                                                                    {pb.combinedNet > 0.01 && ` (${pb.handler} distributes to each)`}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {calculatedBalances.debts.length === 0 ? (
                                                    <div 
                                                        className="flex flex-col items-center justify-center py-6 text-center"
                                                        style={{ textAlign: 'center', padding: '1.5rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
                                                    >
                                                        <div 
                                                            className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-2"
                                                            style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(52, 211, 153, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.5rem' }}
                                                        >
                                                            <Check size={22} color="#34D399" strokeWidth={3} />
                                                        </div>
                                                        <p 
                                                            className="text-sm font-bold text-slate-300 m-0"
                                                            style={{ margin: 0, fontSize: '0.85rem', color: '#CBD5E1', fontWeight: '750' }}
                                                        >
                                                            {groupPrimaryExpenses.length === 0 ? 'No expenses recorded yet' : 'All accounts completely settled!'}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                        {calculatedBalances.debts.map((d, dIdx) => (
                                                            <div
                                                                key={dIdx}
                                                                style={{
                                                                    background: 'rgba(255,255,255,0.04)',
                                                                    padding: '0.85rem 1rem',
                                                                    borderRadius: '16px',
                                                                    border: '1px solid rgba(255,255,255,0.08)',
                                                                    display: 'flex',
                                                                    justifyContent: 'space-between',
                                                                    alignItems: 'center',
                                                                    gap: '0.75rem',
                                                                    flexWrap: 'wrap'
                                                                }}
                                                            >
                                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                                    <div style={{ fontSize: '0.82rem', fontWeight: '750', color: '#F8FAFC', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                                        {formatDisplayName(d.from)} {isMe(d.from) ? 'owe' : 'owes'} <strong style={{ color: '#FFFFFF' }}>{formatDisplayName(d.to)}</strong>
                                                                    </div>
                                                                    <div style={{ fontSize: '1.05rem', fontWeight: '950', color: '#38BDF8', marginTop: '2px' }}>
                                                                        {currSym}{d.amount.toLocaleString()}
                                                                    </div>
                                                                </div>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openCustomPayModal(d)}
                                                                        style={{
                                                                            border: '1px solid rgba(255,255,255,0.2)',
                                                                            background: 'rgba(255,255,255,0.08)',
                                                                            color: '#F8FAFC',
                                                                            padding: '0.4rem 0.75rem',
                                                                            borderRadius: '8px',
                                                                            fontWeight: '800',
                                                                            fontSize: '0.72rem',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s'
                                                                        }}
                                                                        onMouseOver={(ev) => ev.currentTarget.style.background = 'rgba(255,255,255,0.16)'}
                                                                        onMouseOut={(ev) => ev.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                                                                    >
                                                                        Custom Pay
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSettleDebt(d)}
                                                                        style={{
                                                                            border: 'none',
                                                                            background: '#34D399',
                                                                            color: '#064E3B',
                                                                            padding: '0.4rem 0.85rem',
                                                                            borderRadius: '8px',
                                                                            fontWeight: '900',
                                                                            fontSize: '0.72rem',
                                                                            cursor: 'pointer',
                                                                            boxShadow: '0 4px 10px rgba(52, 211, 153, 0.2)'
                                                                        }}
                                                                    >
                                                                        Settle
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Card 3 (Bottom): SETTLEMENTS Section */}
                                            <div className="flex flex-col gap-3">
                                                {/* Top row */}
                                                <div 
                                                    className="flex items-center justify-between px-1"
                                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 0.25rem' }}
                                                >
                                                    <span 
                                                        className="flex items-center gap-1.5 text-xs font-black text-emerald-600 uppercase tracking-wider"
                                                        style={{ fontSize: '0.75rem', fontWeight: '850', color: '#059669', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '5px' }}
                                                    >
                                                        <Check size={14} strokeWidth={2.5} /> SETTLEMENTS ({splitSettlements.length})
                                                    </span>
                                                    <span 
                                                        className="text-xs font-bold text-emerald-600"
                                                        style={{ fontSize: '0.75rem', fontWeight: '800', color: '#059669' }}
                                                    >
                                                        Settled: {currSym}{totalSettledAmount.toLocaleString()}
                                                    </span>
                                                </div>

                                                {/* Settlements Container */}
                                                {splitSettlements.length === 0 ? (
                                                    <div 
                                                        className="h-[68px] min-h-[68px] flex items-center justify-center bg-emerald-50/50 border border-emerald-200 rounded-2xl px-4 text-center"
                                                        style={{ 
                                                            height: '68px',
                                                            minHeight: '68px',
                                                            boxSizing: 'border-box',
                                                            background: 'rgba(236, 253, 245, 0.5)', 
                                                            border: '1px solid #A7F3D0', 
                                                            borderRadius: '16px', 
                                                            padding: '0 1rem', 
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            textAlign: 'center' 
                                                        }}
                                                    >
                                                        <div style={{ fontSize: '0.85rem', fontWeight: '750', color: '#065F46' }}>No settlements recorded yet</div>
                                                    </div>
                                                ) : (
                                                    <div 
                                                        className="flex flex-col gap-2.5 pr-1.5 max-h-[226px] overflow-y-auto" 
                                                        style={{ 
                                                            display: 'flex', 
                                                            flexDirection: 'column', 
                                                            gap: '0.625rem',
                                                            maxHeight: '226px',
                                                            overflowY: 'auto',
                                                            paddingRight: '6px',
                                                            scrollbarWidth: 'thin',
                                                            scrollbarColor: '#CBD5E1 transparent'
                                                        }}
                                                    >
                                                        {splitSettlements.map(s => (
                                                            <div
                                                                key={s.id}
                                                                className="h-[68px] min-h-[68px] shrink-0 bg-emerald-50/50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-sm transition-all"
                                                                style={{
                                                                    height: '68px',
                                                                    minHeight: '68px',
                                                                    flexShrink: 0,
                                                                    boxSizing: 'border-box',
                                                                    background: 'rgba(236, 253, 245, 0.5)',
                                                                    border: '1px solid #A7F3D0',
                                                                    borderRadius: '16px',
                                                                    padding: '0.85rem 1rem',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    gap: '0.75rem'
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                                    {/* Emerald checkmark square icon */}
                                                                    <div 
                                                                        className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 border border-emerald-300 flex items-center justify-center flex-shrink-0"
                                                                        style={{
                                                                            width: '36px',
                                                                            height: '36px',
                                                                            borderRadius: '12px',
                                                                            background: '#DCFCE7',
                                                                            color: '#059669',
                                                                            border: '1px solid #86EFAC',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            flexShrink: 0
                                                                        }}
                                                                    >
                                                                        <Check size={18} strokeWidth={2.5} />
                                                                    </div>
                                                                    <div style={{ minWidth: 0 }}>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                                            <span style={{ fontSize: '0.88rem', fontWeight: '850', color: '#065F46', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                                {s.title}
                                                                            </span>
                                                                            <span 
                                                                                className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300"
                                                                                style={{
                                                                                    display: 'inline-flex',
                                                                                    alignItems: 'center',
                                                                                    padding: '1px 7px',
                                                                                    borderRadius: '9999px',
                                                                                    fontSize: '0.62rem',
                                                                                    fontWeight: '750',
                                                                                    background: '#DCFCE7',
                                                                                    color: '#059669',
                                                                                    border: '1px solid #86EFAC'
                                                                                }}
                                                                            >
                                                                                Settlement
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: '600', marginTop: '2px' }}>
                                                                            Paid by <strong style={{ color: '#065F46' }}>{s.paidBy}</strong> • {s.date}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                                                                    <span style={{ fontSize: '1rem', fontWeight: '950', color: '#059669' }}>
                                                                        +{currSym}{(parseFloat(s.amount) || 0).toLocaleString()}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteExpense(s.id)}
                                                                        title="Delete Settlement"
                                                                        style={{
                                                                            background: 'transparent',
                                                                            border: 'none',
                                                                            color: '#94A3B8',
                                                                            cursor: 'pointer',
                                                                            padding: '4px',
                                                                            borderRadius: '6px',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            transition: 'all 0.15s'
                                                                        }}
                                                                        onMouseOver={(ev) => ev.currentTarget.style.color = '#EF4444'}
                                                                        onMouseOut={(ev) => ev.currentTarget.style.color = '#94A3B8'}
                                                                    >
                                                                        <X size={16} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                                </div>
                            )}
                        </Motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* ──────── MODAL: CREATE GROUP ──────── */}
            <AnimatePresence>
                {isCreateGroupModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden' }}
                        >
                            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>{editingGroupId ? 'Edit Split Ticket' : 'Create Split Ticket'}</h3>
                                <button style={{ background: '#F1F5F9', border: 'none', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', color: '#475569' }} onClick={() => {
                                    setIsCreateGroupModalOpen(false);
                                    setEditingGroupId(null);
                                    setNewParticipantName('');
                                    setNewParticipantEmail('');
                                    setEmailError('');
                                }}><X size={18} /></button>
                            </div>
                            
                            <form onSubmit={handleCreateGroup} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Ticket Title</label>
                                    <input 
                                        required
                                        type="text" 
                                        placeholder="e.g. Goa Trip, Office lunch split"
                                        value={groupForm.title}
                                        onChange={(e) => setGroupForm({ ...groupForm, title: e.target.value })}
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '600' }}
                                    />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Group Currency</label>
                                        <select 
                                            value={groupForm.currency}
                                            onChange={(e) => setGroupForm({ ...groupForm, currency: e.target.value })}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', outline: 'none' }}
                                        >
                                            {currency.code !== 'INR' && currency.code !== 'USD' && currency.code !== 'EUR' && currency.code !== 'GBP' && (
                                                <option value={currency.code}>{currency.code} ({currency.symbol})</option>
                                            )}
                                            <option value="INR">INR (₹)</option>
                                            <option value="USD">USD ($)</option>
                                            <option value="EUR">EUR (€)</option>
                                            <option value="GBP">GBP (£)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Description</label>
                                        <input 
                                            type="text" 
                                            placeholder="Optional details"
                                            value={groupForm.description}
                                            onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                </div>

                                {/* Participants Manager */}
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase' }}>
                                            PARTICIPANTS ({groupForm.participants.length})
                                        </label>
                                        <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: '700' }}>
                                            Strictly @bnxmail.com
                                        </span>
                                    </div>
                                    
                                    {/* Input 1: Add participant name... */}
                                    <div style={{ marginBottom: '0.45rem' }}>
                                        <input 
                                            type="text" 
                                            placeholder="Participant Name (e.g. John Doe)"
                                            value={newParticipantName}
                                            onChange={(e) => setNewParticipantName(e.target.value)}
                                            style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontSize: '0.85rem' }}
                                            onKeyDown={(e) => { if(e.key === 'Enter') { e.preventDefault(); addParticipantToForm(); } }}
                                        />
                                    </div>

                                    {/* Input 2: enter mail + Role + Add Button */}
                                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.45rem' }}>
                                        <input 
                                            type="email" 
                                            placeholder="member@bnxmail.com"
                                            value={newParticipantEmail}
                                            onChange={(e) => {
                                                setNewParticipantEmail(e.target.value);
                                                if (emailError) setEmailError('');
                                            }}
                                            style={{ 
                                                flex: 1, 
                                                padding: '0.65rem 0.85rem', 
                                                borderRadius: '10px', 
                                                border: emailError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', 
                                                outline: 'none', 
                                                boxSizing: 'border-box',
                                                fontSize: '0.85rem'
                                            }}
                                            onKeyDown={(e) => { if(e.key === 'Enter') { e.preventDefault(); addParticipantToForm(); } }}
                                        />
                                        <select
                                            value={newParticipantRole}
                                            onChange={(e) => setNewParticipantRole(e.target.value)}
                                            style={{
                                                padding: '0.65rem 0.6rem',
                                                borderRadius: '10px',
                                                border: '1px solid #E2E8F0',
                                                background: '#F8FAFC',
                                                fontSize: '0.78rem',
                                                fontWeight: '750',
                                                color: '#334155',
                                                outline: 'none',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <option value="editor">✏️ Edit Access</option>
                                            <option value="viewer">👁️ View Only</option>
                                            <option value="admin">👑 Admin</option>
                                        </select>
                                        <button 
                                            type="button"
                                            onClick={addParticipantToForm}
                                            style={{ 
                                                border: 'none', 
                                                background: '#ECFDF5', 
                                                color: '#065F46', 
                                                padding: '0.65rem 0.95rem', 
                                                borderRadius: '10px', 
                                                fontWeight: '900', 
                                                cursor: 'pointer', 
                                                display: 'flex', 
                                                alignItems: 'center', 
                                                gap: '4px',
                                                fontSize: '0.82rem',
                                                whiteSpace: 'nowrap',
                                                flexShrink: 0
                                            }}
                                        >
                                            + Add
                                        </button>
                                    </div>

                                    {/* Inline Error for Email Domain Guard */}
                                    {emailError && (
                                        <div style={{ color: '#EF4444', fontSize: '0.74rem', fontWeight: '750', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px', background: '#FEF2F2', padding: '4px 8px', borderRadius: '6px' }}>
                                            <AlertCircle size={14} />
                                            <span>{emailError}</span>
                                        </div>
                                    )}

                                    {/* Participants List */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '135px', overflowY: 'auto', background: '#F8FAFC', padding: '0.5rem', borderRadius: '12px', border: '1px solid #F1F5F9' }}>
                                        {groupForm.participants.map((p, idx) => {
                                            const pName = getParticipantName(p);
                                            const pEmail = getParticipantEmail(p);
                                            const pRole = getParticipantRole(p);
                                            const pIsAdmin = isParticipantAdmin(p);
                                            const isPrimaryCreator = idx === 0 || pName.toLowerCase() === 'you';

                                            return (
                                                <div 
                                                    key={idx} 
                                                    style={{ 
                                                        display: 'flex', 
                                                        alignItems: 'center', 
                                                        justifyContent: 'space-between',
                                                        background: pIsAdmin ? '#ECFDF5' : 'white', 
                                                        border: pIsAdmin ? '1px solid #A7F3D0' : '1px solid #E2E8F0', 
                                                        padding: '6px 10px', 
                                                        borderRadius: '8px', 
                                                        fontSize: '0.78rem'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
                                                        <span style={{ fontWeight: '800', color: pIsAdmin ? '#047857' : '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {isPrimaryCreator ? `You (${pName})` : pName}
                                                        </span>
                                                        {pEmail && (
                                                            <span style={{ color: '#64748B', fontSize: '0.72rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                ({pEmail})
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                                        {isPrimaryCreator ? (
                                                            <span style={{ background: '#047857', color: 'white', fontSize: '0.65rem', fontWeight: '850', padding: '2px 6px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                <Crown size={10} strokeWidth={2.5} /> Creator & Admin
                                                            </span>
                                                        ) : (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleParticipantRoleInForm(idx)}
                                                                    title="Click to toggle access permission (Viewer -> Edit Access -> Admin)"
                                                                    style={{
                                                                        border: 'none',
                                                                        background: pIsAdmin ? '#ECFDF5' : (pRole === 'editor' ? '#EFF6FF' : '#FFFBEB'),
                                                                        color: pIsAdmin ? '#047857' : (pRole === 'editor' ? '#2563EB' : '#D97706'),
                                                                        fontSize: '0.68rem',
                                                                        fontWeight: '850',
                                                                        padding: '2px 6px',
                                                                        borderRadius: '6px',
                                                                        cursor: 'pointer',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px'
                                                                    }}
                                                                >
                                                                    {pIsAdmin ? (
                                                                        <><Crown size={10} strokeWidth={2.5} /> Admin</>
                                                                    ) : pRole === 'editor' ? (
                                                                        <><Pencil size={10} strokeWidth={2.5} /> Edit Access</>
                                                                    ) : (
                                                                        <><Eye size={10} strokeWidth={2.5} /> View Only</>
                                                                    )}
                                                                </button>
                                                                <span style={{ color: '#94A3B8', fontSize: '0.65rem', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                                    <Clock size={10} /> Pending Invite
                                                                </span>
                                                                <button 
                                                                    type="button" 
                                                                    onClick={() => removeParticipantFromForm(idx)} 
                                                                    style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', padding: '2px', display: 'flex' }}
                                                                    title="Remove member"
                                                                >
                                                                    <X size={13} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <button 
                                    type="submit"
                                    style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '850', fontSize: '0.88rem', cursor: 'pointer', marginTop: '0.5rem' }}
                                >
                                    {editingGroupId ? 'Save Changes' : 'Create Ticket'}
                                </button>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ──────── MODAL: INVITE MEMBER (DIRECT) ──────── */}
            <AnimatePresence>
                {isInviteModalOpen && activeSplit && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '24px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden' }}
                        >
                            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#064E3B' }}>
                                        <UserPlus size={16} />
                                    </div>
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>Invite Member to Split</h3>
                                </div>
                                <button 
                                    style={{ background: '#F1F5F9', border: 'none', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', color: '#475569' }} 
                                    onClick={() => { setIsInviteModalOpen(false); setInviteError(''); }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleInviteNewMember} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                                        Member Email Address (@bnxmail.com strictly required)
                                    </label>
                                    <input
                                        required
                                        type="email"
                                        placeholder="colleague@bnxmail.com"
                                        value={inviteMemberEmail}
                                        onChange={(e) => {
                                            setInviteMemberEmail(e.target.value);
                                            if (inviteError) setInviteError('');
                                        }}
                                        style={{
                                            width: '100%', padding: '0.75rem', borderRadius: '12px',
                                            border: inviteError ? '1.5px solid #EF4444' : '1px solid #E2E8F0',
                                            outline: 'none', boxSizing: 'border-box', fontWeight: '600', fontSize: '0.85rem'
                                        }}
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                                        Member Name (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Rahul Sharma"
                                        value={inviteMemberName}
                                        onChange={(e) => setInviteMemberName(e.target.value)}
                                        style={{
                                            width: '100%', padding: '0.75rem', borderRadius: '12px',
                                            border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '600', fontSize: '0.85rem'
                                        }}
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                                        Designated Access Permission
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                                        <div
                                            onClick={() => setInviteMemberRole('editor')}
                                            style={{
                                                border: inviteMemberRole === 'editor' ? '2px solid #1B6B3A' : '1px solid #E2E8F0',
                                                background: inviteMemberRole === 'editor' ? '#F0FDF4' : 'white',
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.15s'
                                            }}
                                        >
                                            <div style={{ fontSize: '0.78rem', fontWeight: '850', color: inviteMemberRole === 'editor' ? '#166534' : '#334155', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                <Pencil size={13} strokeWidth={2.5} />
                                                <span>Edit Access</span>
                                            </div>
                                            <div style={{ fontSize: '0.67rem', color: '#64748B', marginTop: '2px' }}>
                                                Can record & add expenses
                                            </div>
                                        </div>

                                        <div
                                            onClick={() => setInviteMemberRole('viewer')}
                                            style={{
                                                border: inviteMemberRole === 'viewer' ? '2px solid #1B6B3A' : '1px solid #E2E8F0',
                                                background: inviteMemberRole === 'viewer' ? '#F0FDF4' : 'white',
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.15s'
                                            }}
                                        >
                                            <div style={{ fontSize: '0.78rem', fontWeight: '850', color: inviteMemberRole === 'viewer' ? '#166534' : '#334155', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                <Eye size={13} strokeWidth={2.5} />
                                                <span>View Only</span>
                                            </div>
                                            <div style={{ fontSize: '0.67rem', color: '#64748B', marginTop: '2px' }}>
                                                Can view expenses & balances
                                            </div>
                                        </div>

                                        <div
                                            onClick={() => setInviteMemberRole('admin')}
                                            style={{
                                                border: inviteMemberRole === 'admin' ? '2px solid #047857' : '1px solid #E2E8F0',
                                                background: inviteMemberRole === 'admin' ? '#ECFDF5' : 'white',
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.15s'
                                            }}
                                        >
                                            <div style={{ fontSize: '0.78rem', fontWeight: '850', color: inviteMemberRole === 'admin' ? '#047857' : '#334155', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                <Crown size={13} strokeWidth={2.5} />
                                                <span>Admin</span>
                                            </div>
                                            <div style={{ fontSize: '0.67rem', color: '#64748B', marginTop: '2px' }}>
                                                Full admin access & controls
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {activeSplit.expenses && activeSplit.expenses.filter(e => isPrimaryExpense(e)).length > 0 && (
                                    <div style={{ background: '#F8FAFC', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', margin: 0 }}>
                                            <input
                                                type="checkbox"
                                                checked={includeInPastExpenses}
                                                onChange={(e) => setIncludeInPastExpenses(e.target.checked)}
                                                style={{ width: '16px', height: '16px', marginTop: '2px', accentColor: '#1B6B3A', cursor: 'pointer' }}
                                            />
                                            <div>
                                                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#1E293B' }}>
                                                    Include in previous expenses
                                                </div>
                                                <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '2px', lineHeight: 1.35 }}>
                                                    When unchecked (default), this new member is excluded from earlier expenses and charged ₹0. Check only if you want to recalculate past equal splits to include them.
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                )}

                                {inviteError && (
                                    <div style={{ color: '#EF4444', fontSize: '0.75rem', fontWeight: '750', background: '#FEF2F2', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #FECACA', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <AlertCircle size={15} />
                                        <span>{inviteError}</span>
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => { setIsInviteModalOpen(false); setInviteError(''); }}
                                        style={{ flex: 1, padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', fontWeight: '800', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        style={{ flex: 1.5, padding: '0.75rem', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', fontWeight: '850', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                    >
                                        <Send size={15} /> Send Invitation
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ──────── MODAL: ADD EXPENSE ──────── */}
            <AnimatePresence>
                {isAddExpenseModalOpen && activeSplit && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
                        >
                            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>{editingExpenseId ? 'Edit Expense Item' : 'Record Expense'}</h3>
                                <button style={{ background: '#F1F5F9', border: 'none', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', color: '#475569' }} onClick={closeExpenseModal}><X size={18} /></button>
                            </div>
                            
                            <form onSubmit={handleAddExpense} style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem', flex: 1, background: '#FAFAFA' }}>
                                
                                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Expense Description</label>
                                        <input 
                                            required
                                            type="text" 
                                            placeholder="e.g. Dinner, Uber, Flight ticket"
                                            value={expenseForm.title}
                                            onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '700', fontSize: '0.88rem' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Amount ({activeSplit.currencySymbol})</label>
                                        <input 
                                            required
                                            type="text" 
                                            inputMode="decimal"
                                            placeholder="0.00"
                                            value={expenseForm.amount}
                                            onChange={handleAmountChange}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '900', color: '#1B6B3A', fontSize: '0.95rem' }}
                                        />
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Who Paid?</label>
                                        <select 
                                            value={expenseForm.paidBy}
                                            onChange={(e) => setExpenseForm({ ...expenseForm, paidBy: e.target.value })}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', outline: 'none', fontWeight: '600' }}
                                        >
                                            {activeSplit.participants.map((p, idx) => {
                                                const pName = getParticipantName(p);
                                                const cleanName = pName && pName.includes('@') ? pName.split('@')[0] : pName;
                                                const pEmail = getParticipantEmail(p);
                                                const isParticipantMe = isMe(p);
                                                const optionLabel = isParticipantMe
                                                    ? (cleanName && cleanName.toLowerCase() !== 'you' ? `You (${cleanName})` : 'You')
                                                    : cleanName;
                                                return (
                                                    <option key={pEmail || pName || idx} value={pName}>
                                                        {optionLabel}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Date</label>
                                        <input 
                                            type="date"
                                            min="1900-01-01"
                                            max="2100-12-31"
                                            value={expenseForm.date}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (val) {
                                                    const yr = parseInt(val.split('-')[0], 10);
                                                    if (!isNaN(yr) && val.split('-')[0].length === 4 && (yr < 1900 || yr > 2100)) {
                                                        return;
                                                    }
                                                }
                                                setExpenseForm({ ...expenseForm, date: val });
                                            }}
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '600' }}
                                        />
                                    </div>
                                </div> {/* End Grid */}

                                {/* ATTACH YOUR EXPENSES */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                                        ATTACH YOUR EXPENSES
                                    </label>
                                    
                                    <input 
                                        id="expense-attachment-input"
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,application/pdf"
                                        style={{ display: 'none' }}
                                        onChange={handleFileChange}
                                    />

                                    {expenseForm.attachmentFile || expenseForm.attachmentName ? (
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#ECFDF5', border: '1.5px solid #A7F3D0', borderRadius: '12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                <FileText size={18} style={{ color: '#059669', flexShrink: 0 }} />
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontSize: '0.82rem', fontWeight: '850', color: '#064E3B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {expenseForm.attachmentName}
                                                    </div>
                                                    {expenseForm.attachmentSizeKb && (
                                                        <div style={{ fontSize: '0.68rem', fontWeight: '750', color: '#047857' }}>
                                                            {expenseForm.attachmentSizeKb} KB
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <button 
                                                type="button" 
                                                onClick={handleRemoveFile}
                                                style={{ border: 'none', background: '#D1FAE5', color: '#065F46', padding: '4px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginLeft: '8px' }}
                                                title="Remove attachment"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ) : (
                                        <div 
                                            onClick={() => document.getElementById('expense-attachment-input')?.click()}
                                            style={{ 
                                                border: '1.5px dashed #CBD5E1', 
                                                borderRadius: '12px', 
                                                padding: '0.9rem', 
                                                textAlign: 'center', 
                                                cursor: 'pointer', 
                                                background: '#FFFFFF',
                                                transition: 'all 0.2s',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                alignItems: 'center',
                                                gap: '4px'
                                            }}
                                            onMouseOver={(e) => { e.currentTarget.style.borderColor = '#10B981'; e.currentTarget.style.background = '#F0FDF4'; }}
                                            onMouseOut={(e) => { e.currentTarget.style.borderColor = '#CBD5E1'; e.currentTarget.style.background = '#FFFFFF'; }}
                                        >
                                            <Upload size={18} style={{ color: '#059669' }} />
                                            <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#334155' }}>Click to upload invoice / receipt copy</span>
                                            <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '600' }}>Supports PNG, JPG, WEBP, or PDF (up to 20MB)</span>
                                        </div>
                                    )}
                                </div>

                                {/* Split Type Protocol */}
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Splitting Protocol</label>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                        <button 
                                            type="button"
                                            onClick={() => setExpenseForm({ ...expenseForm, splitType: 'equal' })}
                                            style={{ 
                                                padding: '0.6rem', borderRadius: '10px', 
                                                border: expenseForm.splitType === 'equal' ? '2px solid #1B6B3A' : '1px solid #E2E8F0',
                                                background: expenseForm.splitType === 'equal' ? 'white' : '#F8FAFC', 
                                                fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', color: expenseForm.splitType === 'equal' ? '#1B6B3A' : '#475569'
                                            }}
                                        >
                                            Split Equally
                                        </button>
                                        <button 
                                            type="button"
                                            onClick={() => setExpenseForm({ ...expenseForm, splitType: 'custom' })}
                                            style={{ 
                                                padding: '0.6rem', borderRadius: '10px', 
                                                border: expenseForm.splitType === 'custom' ? '2px solid #1B6B3A' : '1px solid #E2E8F0',
                                                background: expenseForm.splitType === 'custom' ? 'white' : '#F8FAFC', 
                                                fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', color: expenseForm.splitType === 'custom' ? '#1B6B3A' : '#475569'
                                            }}
                                        >
                                            Customize Shares
                                        </button>
                                    </div>
                                </div>

                                {/* Dynamic Shares Breakdown */}
                                <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '1rem', border: '1px solid #E2E8F0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                                        <h4 style={{ margin: 0, fontSize: '0.75rem', fontWeight: '900', color: '#475569', textTransform: 'uppercase' }}>Shares Allocations</h4>
                                        {expenseForm.splitType === 'custom' && (() => {
                                            const totalAmt = parseFloat(expenseForm.amount) || 0;
                                            const sum = activeSplit.participants.reduce((s, part) => {
                                                const pN = getParticipantName(part);
                                                const pE = getParticipantEmail(part);
                                                return s + (parseFloat(expenseForm.shares[pN] ?? (pE ? expenseForm.shares[pE] : 0)) || 0);
                                            }, 0);
                                            const remaining = Math.max(0, Math.round((totalAmt - sum) * 100) / 100);
                                            return (
                                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: remaining === 0 && totalAmt > 0 ? '#059669' : '#0284C7' }}>
                                                    Max Total: {activeSplit.currencySymbol}{totalAmt.toLocaleString('en-IN')} • Remaining: {activeSplit.currencySymbol}{remaining.toLocaleString('en-IN')}
                                                </span>
                                            );
                                        })()}
                                    </div>
                                    
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                        {activeSplit.participants.map((p, idx) => {
                                            const pName = getParticipantName(p);
                                            const pEmail = getParticipantEmail(p);
                                            const totalAmt = parseFloat(expenseForm.amount) || 0;
                                            const equalShare = totalAmt / activeSplit.participants.length;
                                            const otherMembersSum = activeSplit.participants.reduce((s, otherP, oIdx) => {
                                                if (oIdx === idx) return s;
                                                const oName = getParticipantName(otherP);
                                                const oEmail = getParticipantEmail(otherP);
                                                return s + (parseFloat(expenseForm.shares[oName] ?? (oEmail ? expenseForm.shares[oEmail] : 0)) || 0);
                                            }, 0);
                                            const maxForMember = Math.max(0, Math.round((totalAmt - otherMembersSum) * 100) / 100);
                                            return (
                                                <div key={pEmail || pName || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                                                    <span style={{ fontSize: '0.82rem', fontWeight: '750', color: '#1F2937', minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word', flex: 1 }}>
                                                        {formatDisplayName(p)} {isMe(p) && pName !== 'You' ? <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 'normal' }}>({pName})</span> : pEmail ? <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 'normal' }}>({pEmail})</span> : null}
                                                    </span>
                                                    
                                                    {expenseForm.splitType === 'equal' ? (
                                                        <span style={{ fontSize: '0.85rem', fontWeight: '900', color: '#1E293B', flexShrink: 0 }}>
                                                            {activeSplit.currencySymbol}{Number.isFinite(equalShare) ? equalShare.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                                                        </span>
                                                    ) : (
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                                            <span style={{ fontSize: '0.85rem', fontWeight: '850', color: '#64748B' }}>{activeSplit.currencySymbol}</span>
                                                            <input 
                                                                required
                                                                type="number"
                                                                min="0"
                                                                max={maxForMember}
                                                                step="any"
                                                                inputMode="decimal"
                                                                placeholder="0.00"
                                                                value={expenseForm.shares[pName] ?? (pEmail ? expenseForm.shares[pEmail] : '') ?? ''}
                                                                onKeyDown={(e) => { if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault(); }}
                                                                onChange={(e) => {
                                                                    let val = e.target.value;
                                                                    if (Number(val) < 0) return;
                                                                    val = val.replace(/[^0-9.]/g, '');
                                                                    const parts = val.split('.');
                                                                    if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
                                                                    let intPart = parts[0] || '';
                                                                    if (intPart.length > 12) intPart = intPart.slice(0, 12);
                                                                    let decPart = parts[1] !== undefined ? '.' + parts[1].slice(0, 2) : '';
                                                                    let cleanVal = intPart + decPart;
                                                                    if (cleanVal !== '' && Number(cleanVal) > maxForMember) {
                                                                        cleanVal = String(maxForMember);
                                                                    }
                                                                    const newShares = { ...expenseForm.shares };
                                                                    newShares[pName] = cleanVal;
                                                                    if (pEmail) newShares[pEmail] = cleanVal;
                                                                    setExpenseForm({ ...expenseForm, shares: newShares });
                                                                }}
                                                                title={`Maximum allowed share: ${activeSplit.currencySymbol}${maxForMember}`}
                                                                style={{ width: '105px', padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', outline: 'none', fontWeight: '900', textAlign: 'right', fontSize: '0.82rem', color: '#1B6B3A' }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Custom Shares Sum Warning */}
                                    {expenseForm.splitType === 'custom' && (() => {
                                        const totalAmt = parseFloat(expenseForm.amount) || 0;
                                        const sum = activeSplit.participants.reduce((s, p) => {
                                            const pName = getParticipantName(p);
                                            const pEmail = getParticipantEmail(p);
                                            return s + (parseFloat(expenseForm.shares[pName] ?? (pEmail ? expenseForm.shares[pEmail] : 0)) || 0);
                                        }, 0);
                                        const difference = totalAmt - sum;
                                        return (
                                            <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '6px', color: Math.abs(difference) < 0.1 ? '#059669' : '#DC2626' }}>
                                                <AlertCircle size={14} />
                                                <span style={{ fontSize: '0.75rem', fontWeight: '800' }}>
                                                    {Math.abs(difference) < 0.1 
                                                        ? 'All allocations match total perfectly!' 
                                                        : `Allocated: ${activeSplit.currencySymbol}${Number.isFinite(sum) ? sum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'} (${difference > 0 ? 'Remaining' : 'Over'}: ${activeSplit.currencySymbol}${Number.isFinite(difference) ? Math.abs(difference).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'})`
                                                    }
                                                </span>
                                            </div>
                                        );
                                    })()}
                                </div>

                                <button 
                                    type="submit"
                                    disabled={hasInvalidCustomShares}
                                    title={hasInvalidCustomShares ? 'Please ensure all participants have non-negative shares and the total matches the expense amount' : ''}
                                    style={{ 
                                        width: '100%', 
                                        padding: '0.75rem', 
                                        borderRadius: '12px', 
                                        background: hasInvalidCustomShares ? '#94A3B8' : 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', 
                                        color: 'white', 
                                        border: 'none', 
                                        fontWeight: '850', 
                                        fontSize: '0.88rem', 
                                        cursor: hasInvalidCustomShares ? 'not-allowed' : 'pointer', 
                                        marginTop: '0.5rem',
                                        opacity: hasInvalidCustomShares ? 0.6 : 1
                                    }}
                                >
                                    {editingExpenseId ? 'Save Changes' : 'Log Expense'}
                                </button>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ──────── MODAL: CUSTOM PAY SETTLEMENT ──────── */}
            <AnimatePresence>
                {isCustomPayModalOpen && customPayDebt && activeSplit && (() => {
                    const eligibleExpenses = getEligibleExpensesForDebt(customPayDebt, activeSplit.expenses || [], activeSplit.participants || []);
                    return (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, padding: '1rem' }}>
                            <Motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden' }}
                            >
                                {/* Header */}
                                <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>Custom Expense Settlement</h3>
                                        <p style={{ fontSize: '0.75rem', color: '#64748B', margin: '2px 0 0 0', fontWeight: '600' }}>Settle debt linked to a specific purchase</p>
                                    </div>
                                    <button 
                                        type="button"
                                        style={{ background: '#F1F5F9', border: 'none', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', color: '#475569' }} 
                                        onClick={() => {
                                            setIsCustomPayModalOpen(false);
                                            setCustomPayDebt(null);
                                        }}
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <form onSubmit={handleCustomPaySubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    {/* Debtor & Creditor Overview */}
                                    <div style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', borderRadius: '18px', padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '850', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Settlement Flow</div>
                                            <div style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <span style={{ color: '#DC2626' }}>{formatDisplayName(customPayDebt.from)}</span>
                                                <span style={{ color: '#94A3B8' }}>➔</span>
                                                <span style={{ color: '#059669' }}>{formatDisplayName(customPayDebt.to)}</span>
                                            </div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '850', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Outstanding Debt</div>
                                            <div style={{ fontSize: '1rem', fontWeight: '950', color: '#0284C7', marginTop: '3px' }}>
                                                {activeSplit.currencySymbol || '₹'}{customPayDebt.amount.toLocaleString()}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expense Selector: Dropdown / Radio list */}
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.03em' }}>
                                            Select Expense Paid by {formatDisplayName(customPayDebt.to)}
                                        </label>

                                        {eligibleExpenses.length > 0 ? (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto', paddingRight: '4px' }}>
                                                {eligibleExpenses.map(exp => {
                                                    const isSelected = String(customPayExpenseId) === String(exp.id);
                                                    return (
                                                        <div 
                                                            key={exp.id}
                                                            onClick={() => handleSelectExpenseForPay(exp.id)}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                padding: '0.75rem 0.9rem',
                                                                borderRadius: '14px',
                                                                border: isSelected ? '2px solid #059669' : '1px solid #E2E8F0',
                                                                background: isSelected ? '#F0FDF4' : '#FFFFFF',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.15s'
                                                            }}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                                <input 
                                                                    type="radio" 
                                                                    name="customPayExpense" 
                                                                    checked={isSelected} 
                                                                    onChange={() => handleSelectExpenseForPay(exp.id)} 
                                                                    style={{ accentColor: '#059669', cursor: 'pointer', flexShrink: 0 }}
                                                                />
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div style={{ fontSize: '0.88rem', fontWeight: '800', color: isSelected ? '#065F46' : '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                        {exp.title}
                                                                    </div>
                                                                    <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '600', marginTop: '1px' }}>
                                                                        Total: {activeSplit.currencySymbol || '₹'}{(parseFloat(exp.amount) || 0).toLocaleString()} • {exp.date}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '0.75rem' }}>
                                                                <span style={{ fontSize: '0.65rem', fontWeight: '800', color: isSelected ? '#047857' : '#64748B', display: 'block', textTransform: 'uppercase' }}>
                                                                    Member Share
                                                                </span>
                                                                <span style={{ fontSize: '0.88rem', fontWeight: '900', color: isSelected ? '#059669' : '#0F172A' }}>
                                                                    {activeSplit.currencySymbol || '₹'}{exp.memberShare.toLocaleString()}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div style={{ padding: '1rem', background: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0', fontSize: '0.8rem', color: '#64748B', textAlign: 'center' }}>
                                                No individual itemized purchases found for {customPayDebt.to}. Settlement will be logged against the general debt.
                                            </div>
                                        )}
                                    </div>

                                    {/* Amount Input */}
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                            <label style={{ fontSize: '0.72rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                                Settlement Amount ({activeSplit.currencySymbol || '₹'})
                                            </label>
                                            {customPayExpenseId && eligibleExpenses.length > 0 && (
                                                <button 
                                                    type="button"
                                                    onClick={() => {
                                                        const exp = eligibleExpenses.find(e => String(e.id) === String(customPayExpenseId));
                                                        if (exp && customPayDebt) {
                                                            const rawShare = parseFloat(exp.memberShare) || customPayDebt.amount;
                                                            const amountToPay = Math.min(rawShare, customPayDebt.amount);
                                                            setCustomPayAmount(String(amountToPay));
                                                        }
                                                    }}
                                                    style={{ background: 'none', border: 'none', color: '#059669', fontSize: '0.72rem', fontWeight: '850', cursor: 'pointer', padding: 0 }}
                                                >
                                                    Fill Share Amount
                                                </button>
                                            )}
                                        </div>
                                        <div style={{ position: 'relative' }}>
                                            <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', fontWeight: '850', color: '#94A3B8' }}>
                                                {activeSplit.currencySymbol || '₹'}
                                            </span>
                                            <input 
                                                required
                                                type="number" 
                                                min="0.01" 
                                                max={customPayDebt.amount}
                                                step="any"
                                                placeholder="0.00"
                                                value={customPayAmount}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val === '') {
                                                        setCustomPayAmount('');
                                                        return;
                                                    }
                                                    const num = parseFloat(val);
                                                    if (customPayDebt && num > customPayDebt.amount) {
                                                        setCustomPayAmount(String(customPayDebt.amount));
                                                    } else {
                                                        setCustomPayAmount(val);
                                                    }
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.75rem 1rem 0.75rem 2.25rem',
                                                    borderRadius: '14px',
                                                    border: '1.5px solid #E2E8F0',
                                                    outline: 'none',
                                                    fontSize: '0.95rem',
                                                    fontWeight: '800',
                                                    color: '#0F172A',
                                                    boxSizing: 'border-box'
                                                }}
                                                onFocus={(e) => e.target.style.borderColor = '#059669'}
                                                onBlur={(e) => e.target.style.borderColor = '#E2E8F0'}
                                            />
                                        </div>
                                        {customPayDebt && Number(customPayAmount) >= customPayDebt.amount && (
                                            <div style={{ fontSize: '0.68rem', color: '#059669', fontWeight: '700', marginTop: '0.3rem' }}>
                                                Capped at debtor's net outstanding debt ({activeSplit.currencySymbol || '₹'}{customPayDebt.amount.toLocaleString()})
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
                                        <button 
                                            type="button" 
                                            onClick={() => {
                                                setIsCustomPayModalOpen(false);
                                                setCustomPayDebt(null);
                                            }}
                                            style={{ flex: 1, padding: '0.8rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Cancel
                                        </button>
                                        <button 
                                            type="submit" 
                                            disabled={!customPayAmount || Number(customPayAmount) <= 0 || (customPayDebt && Number(customPayAmount) > customPayDebt.amount)}
                                            style={{ 
                                                flex: 1.5, 
                                                padding: '0.8rem', 
                                                borderRadius: '14px', 
                                                border: 'none', 
                                                background: (!customPayAmount || Number(customPayAmount) <= 0 || (customPayDebt && Number(customPayAmount) > customPayDebt.amount)) ? '#94A3B8' : 'linear-gradient(135deg, #059669 0%, #047857 100%)', 
                                                color: 'white', 
                                                fontWeight: '850', 
                                                fontSize: '0.85rem', 
                                                cursor: (!customPayAmount || Number(customPayAmount) <= 0 || (customPayDebt && Number(customPayAmount) > customPayDebt.amount)) ? 'not-allowed' : 'pointer',
                                                boxShadow: (!customPayAmount || Number(customPayAmount) <= 0 || (customPayDebt && Number(customPayAmount) > customPayDebt.amount)) ? 'none' : '0 4px 14px rgba(5, 150, 105, 0.25)' 
                                            }}
                                        >
                                            Record Settlement
                                        </button>
                                    </div>
                                </form>
                            </Motion.div>
                        </div>
                    );
                })()}
            </AnimatePresence>

            {/* ──────── MODAL: ATTACHMENT PREVIEW ──────── */}
            <AnimatePresence>
                {previewAttachment && (
                    <div 
                        className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
                        style={{ 
                            position: 'fixed', 
                            inset: 0, 
                            background: 'rgba(2, 6, 23, 0.85)', 
                            backdropFilter: 'blur(8px)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            zIndex: 1100,
                            padding: '1rem'
                        }}
                        onClick={() => setPreviewAttachment(null)}
                    >
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                            style={{ 
                                background: '#FFFFFF', 
                                width: '100%', 
                                maxWidth: '42rem', // max-w-2xl
                                maxHeight: '90vh', 
                                borderRadius: '24px', 
                                boxShadow: '0 25px 50px -12px rgba(0,0,0,0.45)', 
                                overflow: 'hidden', 
                                display: 'flex', 
                                flexDirection: 'column' 
                            }}
                        >
                            {/* Modal Header */}
                            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, background: '#FAFAFA' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                                    <FileText size={18} style={{ color: '#059669', flexShrink: 0 }} />
                                    <h3 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#0F172A', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {previewAttachment.name || 'Expense Attachment'}
                                    </h3>
                                </div>
                                
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {previewAttachment.url && (
                                        <a 
                                            href={previewAttachment.url}
                                            download={previewAttachment.name || 'document'}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{ 
                                                display: 'inline-flex', 
                                                alignItems: 'center', 
                                                gap: '5px', 
                                                padding: '0.45rem 0.85rem', 
                                                borderRadius: '10px', 
                                                background: '#ECFDF5', 
                                                color: '#065F46', 
                                                textDecoration: 'none', 
                                                fontSize: '0.78rem', 
                                                fontWeight: '850',
                                                border: '1px solid #A7F3D0',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <Download size={13} /> Download
                                        </a>
                                    )}
                                    <button 
                                        style={{ 
                                            background: '#F1F5F9', 
                                            border: 'none', 
                                            borderRadius: '10px', 
                                            padding: '0.45rem', 
                                            cursor: 'pointer', 
                                            color: '#475569',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }} 
                                        onClick={() => setPreviewAttachment(null)}
                                        title="Close preview"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Modal Content */}
                            <div style={{ flex: 1, padding: '1rem', background: '#0F172A', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'auto', minHeight: '340px' }}>
                                {isPdfFile(previewAttachment.url || previewAttachment.name) ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center">
                                        <iframe 
                                            src={previewAttachment.url}
                                            title="PDF Preview"
                                            className="w-full h-[500px]"
                                            style={{ width: '100%', height: '500px', border: 'none', borderRadius: '12px', background: 'white' }}
                                        />
                                        <div className="mt-2 text-center text-xs text-slate-400">
                                            If PDF preview does not display,{' '}
                                            <a 
                                                href={previewAttachment.url} 
                                                target="_blank" 
                                                rel="noopener noreferrer" 
                                                download={previewAttachment.name || 'document.pdf'}
                                                className="font-bold text-emerald-400 hover:underline"
                                            >
                                                click here to download or open directly
                                            </a>.
                                        </div>
                                    </div>
                                ) : (
                                    <img 
                                        src={previewAttachment.url} 
                                        alt={previewAttachment.name || 'Expense Attachment'} 
                                        style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}
                                    />
                                )}
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Pair / Combine Modal */}
            {isPairModalOpen && activeSplit && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, padding: '1rem' }}>
                    <div style={{ background: '#FFFFFF', width: '100%', maxWidth: '460px', borderRadius: '20px', padding: '1.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#064E3B' }}>Pair / Combine Members</h3>
                                <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: '#64748B' }}>One person handles payments for 2+ members; final split divides equally among them.</p>
                            </div>
                            <button type="button" onClick={() => setIsPairModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.35rem', borderRadius: '8px', cursor: 'pointer' }}>
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleSavePair} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#475569', marginBottom: '0.3rem' }}>Pair / Combine Name (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Family, Couple, Roommates"
                                    value={pairForm.name}
                                    onChange={(e) => setPairForm(prev => ({ ...prev, name: e.target.value }))}
                                    style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box', fontSize: '0.86rem' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem' }}>Select 2 or more members to combine *</label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '180px', overflowY: 'auto', padding: '0.5rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                                    {(activeSplit.participants || []).map((p, idx) => {
                                        const pName = getParticipantName(p);
                                        const checked = pairForm.members.includes(pName);
                                        return (
                                            <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', fontWeight: '650', color: '#0F172A', cursor: 'pointer' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        setPairForm(prev => {
                                                            const nextMembers = e.target.checked
                                                                ? [...prev.members, pName]
                                                                : prev.members.filter(m => m !== pName);
                                                            const nextHandler = nextMembers.includes(prev.handler) ? prev.handler : (nextMembers[0] || '');
                                                            return { ...prev, members: nextMembers, handler: nextHandler };
                                                        });
                                                    }}
                                                />
                                                <span>{pName}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '800', color: '#475569', marginBottom: '0.3rem' }}>Payment Handler (Handles combined payments) *</label>
                                <select
                                    value={pairForm.handler}
                                    onChange={(e) => setPairForm(prev => ({ ...prev, handler: e.target.value }))}
                                    disabled={pairForm.members.length === 0}
                                    style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box', fontSize: '0.86rem', background: 'white' }}
                                >
                                    {pairForm.members.length === 0 ? (
                                        <option value="">Select members first</option>
                                    ) : (
                                        pairForm.members.map(m => <option key={m} value={m}>{m}</option>)
                                    )}
                                </select>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.4rem' }}>
                                <button type="button" onClick={() => setIsPairModalOpen(false)} style={{ padding: '0.6rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '700', cursor: 'pointer' }}>Cancel</button>
                                <button type="submit" style={{ padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none', background: '#059669', color: 'white', fontWeight: '800', cursor: 'pointer' }}>Save Pair / Combine</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default BusinessSplitCollect;

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { 
    Users, 
    Plus, 
    Search, 
    TrendingUp, 
    TrendingDown, 
    Building2, 
    Phone, 
    Mail, 
    X,
    Trash2, 
    ChevronRight, 
    ArrowLeftRight, 
    Coins, 
    Calendar, 
    Bell, 
    MessageSquare, 
    CheckCircle2,
    Edit2,
    Pin,
    MoreVertical,
    Share2,
    Tag,
    Clock,
    Check,
    UserPlus,
    AlertCircle,
    FolderKanban,
    ShieldCheck,
    Wallet,
    PieChart,
    Layers,
    Lock,
    Paperclip,
    FileText,
    Eye,
    Download,
    Send
} from 'lucide-react';
import { peopleService } from '../services/peopleService';
import { apiClient as api } from '../api/client';
import { settingsService } from '../services/settingsService';
import { profileService } from '../services/profileService';
import FilterableTableHead from '../components/FilterableTableHead';
import { applyTableFilters } from '../utils/filterUtils';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import { validatePhone, validateEmail } from '../utils/validationRules';
import { useCurrency } from '../context';

const BusinessPeople = () => {
    const { currency, formatCurrency } = useCurrency();
    const [activeTab, setActiveTab] = useState('contacts'); // 'contacts', 'transactions', 'reminders'
    const [searchTerm, setSearchTerm] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const queryClient = useQueryClient();

    // Modals states
    const [isContactModalOpen, setIsContactModalOpen] = useState(false);
    const [isTxModalOpen, setIsTxModalOpen] = useState(false);
    const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
    const [isDispatching, setIsDispatching] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const isDispatchingRef = React.useRef(false);
    const isSavingInlineRemRef = React.useRef(false);
    const [selectedPersonId, setSelectedPersonId] = useState(null);
    const [editingContactId, setEditingContactId] = useState(null);
    const [editingTxId, setEditingTxId] = useState(null);
    const [editingRemId, setEditingRemId] = useState(null);
    const [alertToDelete, setAlertToDelete] = useState(null);

    // Customization Filters state
    const [groupFilter, setGroupFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');
    const [colFilters, setColFilters] = useState({});

    React.useEffect(() => {
        setColFilters({});
    }, [activeTab]);

    // Relationship filter state (All, Suppliers, Customers, Relatives, Friends, Colleagues, Business, Others)
    const [relationshipFilter, setRelationshipFilter] = useState('All');

    // Bill / Proof document preview modal state
    const [proofModalUrl, setProofModalUrl] = useState(null);
    const [proofModalTitle, setProofModalTitle] = useState('');

    // Forms input states
    const [contactForm, setContactForm] = useState({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '', contact_info: '', initial_exposure: '', exposure_type: 'receivable' });
    const [txForm, setTxForm] = useState({ person_id: '', type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '', bill_url: '', bill_name: '' });
    const [reminderForm, setReminderForm] = useState({ person_id: '', title: '', amount: '', due_date: new Date().toISOString().split('T')[0], notes: '' });

    // Inline validation error states
    const [contactLoyaltyError, setContactLoyaltyError] = useState('');
    const [contactEmailError, setContactEmailError] = useState('');
    const [contactPhoneError, setContactPhoneError] = useState('');
    const [txAmountError, setTxAmountError] = useState('');
    const [inlineTxAmountError, setInlineTxAmountError] = useState('');
    const [reminderAmountError, setReminderAmountError] = useState('');
    const [inlineRemAmountError, setInlineRemAmountError] = useState('');

    // Inline Transaction state inside popup
    const [isInlineTxOpen, setIsInlineTxOpen] = useState(false);
    const [inlineTxForm, setInlineTxForm] = useState({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '', bill_url: '', bill_name: '' });

    // Inline Reminder/Maturity state inside popup
    const [isInlineRemOpen, setIsInlineRemOpen] = useState(false);
    const [inlineRemForm, setInlineRemForm] = useState({ title: '', amount: '', due_date: new Date().toISOString().split('T')[0] });

    // Ledger search inside person detail modal
    const [ledgerSearchTerm, setLedgerSearchTerm] = useState('');
    const [showLedgerSearch, setShowLedgerSearch] = useState(false);

    const [pinnedPeopleIds, setPinnedPeopleIds] = useState(() => {
        const saved = localStorage.getItem('cliks_pinned_people');
        return saved ? JSON.parse(saved) : [];
    });
    const [activeMenuId, setActiveMenuId] = useState(null);

    // Share Reminder Modal State
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [shareModalData, setShareModalData] = useState(null); // { person, balance }
    const [shareAmount, setShareAmount] = useState('');
    const [shareDate, setShareDate] = useState(new Date().toISOString().split('T')[0]);

    // Financial Groups State
    const [selectedGroupId, setSelectedGroupId] = useState(null);
    const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);
    const [isAddGroupTxModalOpen, setIsAddGroupTxModalOpen] = useState(false);
    const [isInviteMemberModalOpen, setIsInviteMemberModalOpen] = useState(false);
    const [groupActiveSubTab, setGroupActiveSubTab] = useState('balances'); // 'balances', 'transactions', 'members'
    const [newGroupForm, setNewGroupForm] = useState({
        name: '',
        description: '',
        group_type: 'syndicate',
        target_amount: '',
        currency: 'INR',
        members: []
    });
    const [tempMemberInput, setTempMemberInput] = useState({ name: '', email: '', role: 'member' });
    const [tempMemberEmailError, setTempMemberEmailError] = useState('');
    const [groupTxForm, setGroupTxForm] = useState({
        type: 'expense',
        amount: '',
        title: '',
        category: 'General',
        notes: '',
        date: new Date().toISOString().split('T')[0]
    });
    const [inviteMemberForm, setInviteMemberForm] = useState({ name: '', email: '', role: 'member' });
    const [inviteMemberEmailError, setInviteMemberEmailError] = useState('');
    const [privateNoteModalData, setPrivateNoteModalData] = useState(null);
    const [privateNoteForm, setPrivateNoteForm] = useState({ amount: '', notes: '' });

    React.useEffect(() => {
        if (shareModalData) {
            const person = shareModalData.person;
            const verifiedBalance = Math.max(0, Number(person?.netExposure || person?.net_balance || shareModalData.balance || 0));
            setShareAmount(verifiedBalance.toString());
            setShareDate(new Date().toISOString().split('T')[0]);
        }
    }, [shareModalData]);

    // Fetch user profile for sending reminders
    const { data: userProfile } = useQuery({
        queryKey: ['profile'],
        queryFn: profileService.getProfile,
    });

    React.useEffect(() => {
        const handleGlobalClick = () => setActiveMenuId(null);
        window.addEventListener('click', handleGlobalClick);
        return () => window.removeEventListener('click', handleGlobalClick);
    }, []);

    React.useEffect(() => {
        setIsInlineTxOpen(false);
        setIsInlineRemOpen(false);
        setEditingTxId(null);
        setLedgerSearchTerm('');
        setShowLedgerSearch(false);
        setInlineTxForm({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '' });
        setInlineRemForm({ title: '', amount: '', due_date: new Date().toISOString().split('T')[0] });
    }, [selectedPersonId]);

    // Settings Configuration
    const { data: userSettings } = useQuery({
        queryKey: ['business-settings'],
        queryFn: settingsService.getSettings,
    });
    const activeConfig = userSettings?.data || userSettings || {};

    const getContactMeta = (contactInfo) => {
        try {
            if (contactInfo && (contactInfo.startsWith('{') || contactInfo.startsWith('['))) {
                return JSON.parse(contactInfo);
            }
        } catch {
            // fallback to default metadata
        }
        return {
            status: contactInfo === 'inactive' ? 'inactive' : 'active',
            loyalty_points: 0
        };
    };

    const serializeContactMeta = (status, loyaltyPoints) => {
        return JSON.stringify({
            status: status || 'active',
            loyalty_points: parseInt(loyaltyPoints) || 0
        });
    };

    // ── Queries ─────────────────────────────────────────────────────────────
    const { data: peopleRes = [], isLoading: isPeopleLoading } = useQuery({
        queryKey: ['people-list', searchTerm],
        queryFn: () => peopleService.getPeople({ search: searchTerm }),
    });

    // ── Incoming Connection Requests ─────────────────────────────────────────
    const { data: incomingRequests = [], refetch: refetchIncomingRequests } = useQuery({
        queryKey: ['people-incoming-requests'],
        queryFn: () => peopleService.getIncomingRequests(),
    });

    const respondRequestMutation = useMutation({
        mutationFn: ({ id, action, role_type }) => peopleService.respondToRequest(id, action, role_type),
        onSuccess: (res, variables) => {
            queryClient.invalidateQueries({ queryKey: ['people-incoming-requests'] });
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            alert(`Connection request ${variables.action === 'accept' ? 'accepted! Contact added to your network.' : 'declined.'}`);
        },
        onError: (err) => {
            const msg = err?.response?.data?.message || err?.message || 'Failed to respond to connection request.';
            alert(msg);
        }
    });

    // ── Financial Groups Queries & Mutations ─────────────────────────────────
    const { data: groupsList = [], isLoading: isGroupsLoading } = useQuery({
        queryKey: ['people-groups-list'],
        queryFn: () => peopleService.getGroups(),
    });

    const { data: groupIncomingRequests = [], refetch: refetchGroupIncomingRequests } = useQuery({
        queryKey: ['people-group-incoming-requests'],
        queryFn: () => peopleService.getGroupIncomingRequests(),
    });

    const { data: selectedGroupDetails, isLoading: isGroupDetailsLoading } = useQuery({
        queryKey: ['people-group-details', selectedGroupId],
        queryFn: () => peopleService.getGroupDetails(selectedGroupId),
        enabled: !!selectedGroupId
    });

    const createGroupMutation = useMutation({
        mutationFn: (data) => peopleService.createGroup(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-groups-list'] });
            setIsCreateGroupModalOpen(false);
            setNewGroupForm({ name: '', description: '', group_type: 'syndicate', target_amount: '', currency: 'INR', members: [] });
            setTempMemberInput({ name: '', email: '', role: 'member' });
            setTempMemberEmailError('');
            alert('Financial group created and invitations dispatched!');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to create financial group.');
        }
    });

    const respondGroupRequestMutation = useMutation({
        mutationFn: ({ membershipId, action }) => peopleService.respondToGroupRequest(membershipId, action),
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({ queryKey: ['people-group-incoming-requests'] });
            queryClient.invalidateQueries({ queryKey: ['people-groups-list'] });
            alert(`Group invitation ${vars.action === 'accept' ? 'accepted! You now have access to the group ledger.' : 'declined.'}`);
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to respond to group invitation.');
        }
    });

    const addGroupTxMutation = useMutation({
        mutationFn: (data) => peopleService.addGroupTransaction(selectedGroupId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-group-details', selectedGroupId] });
            queryClient.invalidateQueries({ queryKey: ['people-groups-list'] });
            setIsAddGroupTxModalOpen(false);
            setGroupTxForm({ type: 'expense', amount: '', title: '', category: 'General', notes: '', date: new Date().toISOString().split('T')[0] });
            alert('Transaction recorded in group ledger!');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to add transaction.');
        }
    });

    const inviteMemberMutation = useMutation({
        mutationFn: (data) => peopleService.inviteGroupMember(selectedGroupId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-group-details', selectedGroupId] });
            queryClient.invalidateQueries({ queryKey: ['people-groups-list'] });
            setIsInviteMemberModalOpen(false);
            setInviteMemberForm({ name: '', email: '', role: 'member' });
            setInviteMemberEmailError('');
            alert('Invitation sent to @bnxmail.com member!');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to invite member.');
        }
    });

    const deleteGroupMutation = useMutation({
        mutationFn: (groupId) => peopleService.deleteGroup(groupId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-groups-list'] });
            setSelectedGroupId(null);
            alert('Financial group deleted.');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to delete group.');
        }
    });

    const setPrivateNoteMutation = useMutation({
        mutationFn: ({ memberId, amount, notes }) => peopleService.setMemberPrivateNote(selectedGroupId, memberId, { amount, notes }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-group-details', selectedGroupId] });
            setPrivateNoteModalData(null);
            setPrivateNoteForm({ amount: '', notes: '' });
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to save private note.');
        }
    });

    const deletePrivateNoteMutation = useMutation({
        mutationFn: (memberId) => peopleService.deleteMemberPrivateNote(selectedGroupId, memberId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-group-details', selectedGroupId] });
            setPrivateNoteModalData(null);
            setPrivateNoteForm({ amount: '', notes: '' });
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to delete private note.');
        }
    });

    const { data: transactionsRes = [], isLoading: isTxLoading } = useQuery({
        queryKey: ['people-transactions-all'],
        queryFn: () => peopleService.getAllTransactions(),
    });

    const { data: remindersRes = [], isLoading: isRemindersLoading, refetch: fetchRepaymentAlerts } = useQuery({
        queryKey: ['people-reminders-all'],
        queryFn: () => peopleService.getAllReminders(),
    });

    // ── Top-level person query detail hooks ─────────────────────────────────
    const { data: personDetails, isLoading: isPersonDetailLoading } = useQuery({
        queryKey: ['person-detail', selectedPersonId],
        queryFn: () => peopleService.getPersonById(selectedPersonId),
        enabled: !!selectedPersonId
    });

    const { data: personTx, isLoading: isPersonTxLoading } = useQuery({
        queryKey: ['person-transactions', selectedPersonId],
        queryFn: () => peopleService.getTransactions(selectedPersonId),
        enabled: !!selectedPersonId
    });

    const { data: personReminders, isLoading: isPersonRemLoading } = useQuery({
        queryKey: ['person-reminders', selectedPersonId],
        queryFn: () => peopleService.getReminders(selectedPersonId),
        enabled: !!selectedPersonId
    });

    const computedNetBalance = React.useMemo(() => {
        const txList = personTx?.data || personTx || [];
        if (!Array.isArray(txList) || txList.length === 0) {
            return parseFloat(personDetails?.net_balance || 0);
        }
        return txList.reduce((acc, curr) => {
            const amt = parseFloat(curr.amount || 0);
            return curr.type === 'lent' ? acc + amt : acc - amt;
        }, 0);
    }, [personTx, personDetails]);

    const people = useMemo(() => {
        const list = peopleRes.data || peopleRes || [];
        return [...list].sort((a, b) => {
            const aPinned = pinnedPeopleIds.includes(a.id);
            const bPinned = pinnedPeopleIds.includes(b.id);
            if (aPinned && !bPinned) return -1;
            if (!aPinned && bPinned) return 1;
            const dateA = new Date(a.updatedAt || a.updated_at || a.createdAt || a.created_at || a.date || 0).getTime();
            const dateB = new Date(b.updatedAt || b.updated_at || b.createdAt || b.created_at || b.date || 0).getTime();
            if (dateB !== dateA) return dateB - dateA;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
    }, [peopleRes, pinnedPeopleIds]);

    const transactions = useMemo(() => {
        const list = transactionsRes.data || transactionsRes || [];
        return [...list].sort((a, b) => {
            const dateA = new Date(a.date || a.execution_date || a.updatedAt || a.updated_at || a.createdAt || a.created_at || 0).getTime();
            const dateB = new Date(b.date || b.execution_date || b.updatedAt || b.updated_at || b.createdAt || b.created_at || 0).getTime();
            if (dateB !== dateA) return dateB - dateA;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
    }, [transactionsRes]);

    const alerts = remindersRes.data || remindersRes || [];
    const reminders = alerts;

    const displayAlerts = useMemo(() => {
        const list = Array.isArray(alerts) ? [...alerts] : [];
        const seenIds = new Set();
        const seenComposite = new Set();
        const uniqueAlerts = [];

        for (const a of list) {
            if (!a) continue;

            const idKey = a.id !== undefined && a.id !== null ? String(a.id) : null;
            if (idKey && seenIds.has(idKey)) {
                continue;
            }

            const targetContact = String(a.target_contact || a.person_name || '').trim().toLowerCase();
            const memoLabel = String(a.memo_label || a.title || '').trim().toLowerCase();
            const rawCap = a.claim_cap !== undefined ? a.claim_cap : (a.amount !== undefined ? a.amount : 0);
            const claimCap = Number(rawCap) || 0;
            const rawDate = a.maturity_date || a.due_date || a.maturityDate || a.date || '';
            const maturityDate = String(rawDate).slice(0, 10);

            const compositeKey = `${targetContact}__${memoLabel}__${claimCap}__${maturityDate}`;
            if (seenComposite.has(compositeKey)) {
                continue;
            }

            if (idKey) seenIds.add(idKey);
            seenComposite.add(compositeKey);
            uniqueAlerts.push(a);
        }

        return uniqueAlerts.sort((a, b) => {
            const createdB = b.createdAt || b.created_at;
            const createdA = a.createdAt || a.created_at;
            if (createdB && createdA) {
                const diff = new Date(createdB).getTime() - new Date(createdA).getTime();
                if (diff !== 0) return diff;
            }
            const dateB = b.maturityDate || b.maturity_date || b.due_date || b.date;
            const dateA = a.maturityDate || a.maturity_date || a.due_date || a.date;
            if (dateB && dateA) {
                const diff = new Date(dateB).getTime() - new Date(dateA).getTime();
                if (diff !== 0) return diff;
            }
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
    }, [alerts]);

    const summary = useMemo(() => {
        const totalContacts = people.length;

        // Build per-person transaction aggregations from ledger transactions
        const txByPerson = {};
        if (Array.isArray(transactions)) {
            transactions.forEach(tx => {
                const pid = String(tx.person_id || tx.contact_id || '');
                if (!pid) return;
                if (!txByPerson[pid]) txByPerson[pid] = { lent: 0, borrowed: 0 };
                const amt = parseFloat(tx.amount || 0);
                if (tx.type === 'lent') txByPerson[pid].lent += amt;
                else if (tx.type === 'borrowed') txByPerson[pid].borrowed += amt;
            });
        }

        let totalReceivables = 0;
        let totalReceivablesCollected = 0;
        let totalPayables = 0;
        let totalPayablesPaid = 0;

        const processedIds = new Set();
        (people || []).forEach(p => {
            const pid = String(p.id);
            processedIds.add(pid);

            let lent = parseFloat(p.total_lent || 0);
            let borrowed = parseFloat(p.total_borrowed || 0);

            if (txByPerson[pid]) {
                lent = Math.max(lent, txByPerson[pid].lent);
                borrowed = Math.max(borrowed, txByPerson[pid].borrowed);
            }

            // Fallback to net_balance if total_lent/total_borrowed not populated
            if (lent === 0 && borrowed === 0 && p.net_balance !== undefined) {
                const net = parseFloat(p.net_balance || 0);
                if (net > 0) lent = net;
                else if (net < 0) borrowed = Math.abs(net);
            }

            if (lent >= borrowed) {
                if (lent > 0) {
                    totalReceivables += lent;
                    totalReceivablesCollected += borrowed;
                }
            } else {
                if (borrowed > 0) {
                    totalPayables += borrowed;
                    totalPayablesPaid += lent;
                }
            }
        });

        // Account for any transactions for contacts not in people list
        Object.keys(txByPerson).forEach(pid => {
            if (!processedIds.has(pid)) {
                const { lent, borrowed } = txByPerson[pid];
                if (lent >= borrowed) {
                    if (lent > 0) {
                        totalReceivables += lent;
                        totalReceivablesCollected += borrowed;
                    }
                } else {
                    if (borrowed > 0) {
                        totalPayables += borrowed;
                        totalPayablesPaid += lent;
                    }
                }
            }
        });

        const outstandingReceivables = Math.max(0, totalReceivables - totalReceivablesCollected);
        const outstandingPayables = Math.max(0, totalPayables - totalPayablesPaid);

        return {
            totalContacts,
            totalReceivables,
            totalReceivablesCollected,
            outstandingReceivables,
            totalPayables,
            totalPayablesPaid,
            outstandingPayables
        };
    }, [people, transactions]);

    // ── Mutations ───────────────────────────────────────────────────────────
    const createContactMutation = useMutation({
        mutationFn: (data) => peopleService.createPerson(data),
        onSuccess: (res, variables) => {
            const newPerson = res?.data?.data || res?.data || res || {};
            const contactApiBase = import.meta.env.VITE_CONTACT_API_BASE_URL;
            if (contactApiBase) {
                fetch(`${contactApiBase}/add`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('bnx_auth_token')}`
                    },
                    body: JSON.stringify({
                        externalId: newPerson.id || newPerson.person_id ? String(newPerson.id || newPerson.person_id) : undefined,
                        name: variables.name,
                        phonenumber: variables.phone,
                        email: variables.email,
                        role: variables.role_type || 'network'
                    })
                }).catch(err => console.error('Failed to sync network contact to Bit-Tool:', err));
            }
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            setIsContactModalOpen(false);
            setContactForm({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '', contact_info: '', initial_exposure: '', exposure_type: 'receivable' });
            setContactEmailError('');
            setContactPhoneError('');
            alert('Contact added and invitation request sent.');
        },
        onError: (err) => {
            const errMsg = err?.response?.data?.message || err?.response?.data?.error?.message || err?.message || '';
            if (errMsg.toLowerCase().includes('phone') || (err?.response?.status === 409 && errMsg.toLowerCase().includes('mobile'))) {
                setContactPhoneError('A contact with this mobile number already exists.');
            } else if (errMsg.toLowerCase().includes('bnxmail') || errMsg.toLowerCase().includes('email')) {
                setContactEmailError(errMsg || 'Only official @bnxmail.com domain emails are permitted.');
            } else {
                alert(errMsg || 'Failed to create contact.');
            }
        }
    });

    const updateContactMutation = useMutation({
        mutationFn: (variables) => peopleService.updatePerson(variables.id, variables.data),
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
                        role: variables.data.role_type || 'network'
                    })
                }).catch(err => console.error('Failed to update network contact in Bit-Tool:', err));
            }
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            queryClient.invalidateQueries({ queryKey: ['person-detail', variables.id] });
            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            setIsContactModalOpen(false);
            setEditingContactId(null);
            setContactForm({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '', contact_info: '', initial_exposure: '', exposure_type: 'receivable' });
            setContactEmailError('');
            setContactPhoneError('');
            alert('Contact profile updated.');
        },
        onError: (err) => {
            const errMsg = err?.response?.data?.message || err?.response?.data?.error?.message || err?.message || '';
            if (errMsg.toLowerCase().includes('phone') || err?.response?.status === 409) {
                setContactPhoneError('A contact with this mobile number already exists.');
            } else if (errMsg.toLowerCase().includes('bnxmail')) {
                setContactEmailError('Only official @bnxmail.com domain emails are permitted.');
            } else {
                alert(errMsg || 'Failed to update contact profile.');
            }
        }
    });

    const deleteContactMutation = useMutation({
        mutationFn: (id) => peopleService.deletePerson(id),
        onMutate: async (id) => {
            await queryClient.cancelQueries({ queryKey: ['people-list'] });
            queryClient.setQueriesData({ queryKey: ['people-list'] }, (old) => {
                if (!old) return [];
                const list = Array.isArray(old) ? old : (old?.data || []);
                const filtered = list.filter(p => String(p.id) !== String(id));
                return Array.isArray(old) ? filtered : { ...old, data: filtered };
            });
        },
        onSuccess: (_, deletedId) => {
            queryClient.setQueriesData({ queryKey: ['people-list'] }, (old) => {
                if (!old) return [];
                const list = Array.isArray(old) ? old : (old?.data || []);
                const filtered = list.filter(p => String(p.id) !== String(deletedId));
                return Array.isArray(old) ? filtered : { ...old, data: filtered };
            });
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            alert('Contact deleted successfully.');
        }
    });

    const createTxMutation = useMutation({
        mutationFn: (data) => peopleService.createTransaction(data.person_id, data),
        onSuccess: (res, variables) => {
            const rawNew = res?.data?.data || res?.data || res || {};
            const nowIso = new Date().toISOString();
            const newRecord = {
                ...rawNew,
                person_id: variables.person_id,
                type: variables.type || rawNew.type,
                amount: variables.amount || rawNew.amount,
                date: variables.date || rawNew.date,
                description: variables.description || rawNew.description,
                person_name: people.find(p => String(p.id) === String(variables.person_id))?.name || rawNew.person_name || 'Contact',
                created_at: rawNew.created_at || nowIso,
                updated_at: rawNew.updated_at || nowIso
            };

            // Prepend newRecord to queryClient cache so it appears first immediately
            queryClient.setQueryData(['people-transactions-all'], (old) => {
                const oldList = Array.isArray(old) ? old : (old?.data || []);
                return [newRecord, ...oldList.filter(item => String(item.id) !== String(newRecord.id))];
            });

            if (variables.person_id) {
                queryClient.setQueryData(['person-transactions', variables.person_id], (old) => {
                    const oldList = Array.isArray(old) ? old : (old?.data || []);
                    return [newRecord, ...oldList.filter(item => String(item.id) !== String(newRecord.id))];
                });
            }

            // Bump contact's updated_at in cache so it immediately surfaces to top of contacts list
            queryClient.setQueryData(['people-list', searchTerm], (old) => {
                if (!old) return old;
                const oldList = Array.isArray(old) ? old : (old?.data || []);
                const target = oldList.find(p => String(p.id) === String(variables.person_id));
                if (!target) return old;
                const updatedPerson = {
                    ...target,
                    updated_at: nowIso,
                    updatedAt: nowIso
                };
                const rest = oldList.filter(p => String(p.id) !== String(variables.person_id));
                const nextList = [updatedPerson, ...rest];
                return Array.isArray(old) ? nextList : { ...old, data: nextList };
            });

            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            if (variables.person_id) {
                queryClient.invalidateQueries({ queryKey: ['person-transactions', variables.person_id] });
                queryClient.invalidateQueries({ queryKey: ['person-detail', variables.person_id] });
            }
            setIsTxModalOpen(false);
            setIsInlineTxOpen(false);
            setTxForm({ person_id: '', type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '', bill_url: '', bill_name: '' });
            setInlineTxForm({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '', bill_url: '', bill_name: '' });
            alert('Transaction logged successfully.');
        }
    });

    const updateTxMutation = useMutation({
        mutationFn: (data) => peopleService.updateTransaction(data.person_id, data.id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            if (variables.person_id) {
                queryClient.invalidateQueries({ queryKey: ['person-transactions', variables.person_id] });
                queryClient.invalidateQueries({ queryKey: ['person-detail', variables.person_id] });
            }
            setIsInlineTxOpen(false);
            setEditingTxId(null);
            setInlineTxForm({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '', bill_url: '', bill_name: '' });
            alert('Transaction updated successfully.');
        }
    });

    const deleteTxMutation = useMutation({
        mutationFn: (txn) => peopleService.deleteTransaction(txn.person_id || txn.contact_id || '0', txn.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-transactions-all'] });
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            alert('Transaction removed.');
        },
        onError: (err) => {
            console.error('Delete transaction error:', err);
            alert(err?.message || 'Failed to delete transaction.');
        }
    });

    const createReminderMutation = useMutation({
        mutationFn: (data) => peopleService.createReminder(data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
            if (variables?.person_id || variables?.contact_id) {
                queryClient.invalidateQueries({ queryKey: ['person-reminders', variables.person_id || variables.contact_id] });
            } else {
                queryClient.invalidateQueries({ queryKey: ['person-reminders'] });
            }
            setIsReminderModalOpen(false);
            setReminderForm({ person_id: '', title: '', amount: '', due_date: new Date().toISOString().split('T')[0], notes: '' });
            alert('Repayment alert dispatched successfully.');
        },
        onSettled: () => {
            isDispatchingRef.current = false;
            isSavingInlineRemRef.current = false;
            setIsDispatching(false);
        }
    });

    const updateReminderMutation = useMutation({
        mutationFn: (data) => peopleService.updateReminder(data.person_id, data.id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
            queryClient.invalidateQueries({ queryKey: ['person-reminders', variables.person_id] });
            setIsInlineRemOpen(false);
            setEditingRemId(null);
            setInlineRemForm({ title: '', amount: '', due_date: new Date().toISOString().split('T')[0] });
            alert('Reminder updated successfully.');
        }
    });

    const deleteReminderMutation = useMutation({
        mutationFn: (rem) => peopleService.deleteReminder(rem.person_id || rem.personId || rem.contact_id || rem.id, rem.id),
        onSuccess: (_, variables) => {
            queryClient.setQueryData(['people-reminders-all'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.filter(r => String(r.id) !== String(variables?.id));
            });
            queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
            queryClient.refetchQueries({ queryKey: ['people-reminders-all'] });
            const pId = variables?.person_id || variables?.personId || variables?.contact_id;
            if (pId) {
                queryClient.invalidateQueries({ queryKey: ['person-reminders', pId] });
            }
            alert('Reminder dismissed.');
        }
    });

    // ── Handlers ────────────────────────────────────────────────────────────
    const markReminderCompleted = (rem) => {
        const pId = rem.person_id || rem.personId;
        deleteReminderMutation.mutate(rem, {
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
                if (pId) {
                    queryClient.invalidateQueries({ queryKey: ['person-reminders', pId] });
                }
            }
        });
    };

    const handleSaveContact = (e) => {
        e.preventDefault();
        setContactEmailError('');
        setContactPhoneError('');
        setContactLoyaltyError('');

        const phoneErr = validatePhone(contactForm.phone, true);
        if (phoneErr) return alert(phoneErr);

        // Unique Phone Number Restriction
        const cleanPhone = contactForm.phone ? contactForm.phone.trim() : '';
        if (cleanPhone) {
            const phoneExists = people.some(p => {
                if (editingContactId && String(p.id) === String(editingContactId)) {
                    return false;
                }
                return p.phone && p.phone.trim() === cleanPhone;
            });

            if (phoneExists) {
                setContactPhoneError('A contact with this mobile number already exists.');
                return;
            }
        }

        // BNXMAIL Email Domain Enforcement & Requirement
        const cleanEmail = contactForm.email ? contactForm.email.trim() : '';
        if (!cleanEmail) {
            setContactEmailError('Email is required. Only official @bnxmail.com domain emails are accepted.');
            return;
        }

        const bnxmailRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
        if (!bnxmailRegex.test(cleanEmail)) {
            setContactEmailError('Only official @bnxmail.com domain emails are permitted.');
            return;
        }

        // Prevent self connection request
        const myEmail = (userProfile?.email || '').trim().toLowerCase();
        if (myEmail && cleanEmail.toLowerCase() === myEmail) {
            setContactEmailError('You cannot add your own @bnxmail.com address as a contact.');
            return;
        }

        // Unique Email Validation (Case-insensitive & ignoring extra spaces)
        const lowerEmail = cleanEmail.toLowerCase();
        const exists = people.some(p => {
            if (editingContactId && String(p.id) === String(editingContactId)) {
                return false;
            }
            return p.email && p.email.trim().toLowerCase() === lowerEmail;
        });

        if (exists) {
            setContactEmailError('A contact with this email address already exists in your network.');
            return;
        }

        const meta = getContactMeta(contactForm.contact_info);
        const payload = {
            ...contactForm,
            contact_info: serializeContactMeta(meta.status, 0)
        };
        if (editingContactId) {
            updateContactMutation.mutate({ id: editingContactId, data: payload });
        } else {
            createContactMutation.mutate(payload);
        }
    };

    const handleSendWhatsAppReminder = (person, balance) => {
        setShareModalData({ person, balance });
        setIsShareModalOpen(true);
    };

    const handleDeleteContact = async (id) => {
        if (await customConfirm('Are you sure you want to delete this contact and all associated transactions?')) {
            deleteContactMutation.mutate(id);
        }
    };

    const handleAmountChange = (e) => {
        let val = e.target.value;

        // Remove any character that is not a digit or decimal point
        val = val.replace(/[^0-9.]/g, '');

        // Prevent multiple decimal points
        const parts = val.split('.');
        if (parts.length > 2) {
            val = parts[0] + '.' + parts.slice(1).join('');
        }

        // Restrict integer part strictly to 12 digits
        let integerPart = parts[0] || '';
        if (integerPart.length > 12) {
            integerPart = integerPart.slice(0, 12);
        }

        // Restrict decimal part to 2 digits (if entered)
        let decimalPart = parts[1] !== undefined ? '.' + parts[1].slice(0, 2) : '';

        const finalValue = integerPart + decimalPart;

        setTxAmountError('');
        setTxForm(prev => ({
            ...prev,
            amount: finalValue
        }));
    };

    const handleInlineTxAmountChange = (e) => {
        let val = e.target.value;

        val = val.replace(/[^0-9.]/g, '');

        const parts = val.split('.');
        if (parts.length > 2) {
            val = parts[0] + '.' + parts.slice(1).join('');
        }

        let integerPart = parts[0] || '';
        if (integerPart.length > 12) {
            integerPart = integerPart.slice(0, 12);
        }

        let decimalPart = parts[1] !== undefined ? '.' + parts[1].slice(0, 2) : '';

        const finalValue = integerPart + decimalPart;

        setInlineTxAmountError('');
        setInlineTxForm(prev => ({
            ...prev,
            amount: finalValue
        }));
    };

    const handleProofUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            alert('File size exceeds 10 MB limit.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setTxForm(prev => ({
                ...prev,
                bill_url: reader.result,
                bill_name: file.name
            }));
        };
        reader.readAsDataURL(file);
    };

    const handleInlineProofUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            alert('File size exceeds 10 MB limit.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setInlineTxForm(prev => ({
                ...prev,
                bill_url: reader.result,
                bill_name: file.name
            }));
        };
        reader.readAsDataURL(file);
    };

    const handleSendAlertReminder = async (r) => {
        try {
            await peopleService.dispatchRepaymentAlert(r.id);
            queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
            if (typeof fetchRepaymentAlerts === 'function') {
                await fetchRepaymentAlerts();
            }
            
            const phone = (r.contact_phone || '').replace(/\D/g, '');
            const targetName = r.target_contact || r.person_name || 'Contact';
            const capVal = formatCurrency(r.claim_cap !== undefined ? r.claim_cap : r.amount);
            const dueVal = new Date(r.maturity_date || r.due_date || r.date).toLocaleDateString('en-IN');
            const msg = `Hi ${targetName}, friendly repayment reminder for "${r.memo_label || r.title || 'Settlement'}" of ${capVal} due on ${dueVal}. Sent via Cliks Business.`;
            
            if (phone) {
                const formattedPhone = phone.length === 10 ? '91' + phone : phone;
                window.open(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`, '_blank');
            }
            alert(`Dispatched repayment alert to ${targetName} via email & in-app alert!`);
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to dispatch alert.');
        }
    };

    const handleSaveTx = (e) => {
        e.preventDefault();
        setTxAmountError('');
        if (!txForm.person_id) return alert('Please select a contact.');
        
        const amt = parseFloat(txForm.amount);
        if (!isNaN(amt) && amt < 0) {
            setTxAmountError('Value cap amount cannot be negative.');
            return;
        }

        createTxMutation.mutate(txForm);
    };

    const handleSaveInlineTx = (e) => {
        e.preventDefault();
        setInlineTxAmountError('');
        if (!selectedPersonId) return alert('Target registry contact missing.');

        const amt = parseFloat(inlineTxForm.amount);
        if (!isNaN(amt) && amt < 0) {
            setInlineTxAmountError('Value cap amount cannot be negative.');
            return;
        }

        if (editingTxId) {
            updateTxMutation.mutate({ ...inlineTxForm, person_id: selectedPersonId, id: editingTxId });
        } else {
            createTxMutation.mutate({ ...inlineTxForm, person_id: selectedPersonId });
        }
    };

    const handleSaveInlineRem = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }

        if (isSavingInlineRemRef.current || createReminderMutation.isPending || updateReminderMutation.isPending) return;
        isSavingInlineRemRef.current = true;

        setInlineRemAmountError('');
        if (!selectedPersonId) {
            isSavingInlineRemRef.current = false;
            return alert('Target registry contact missing.');
        }
        
        const amt = parseFloat(inlineRemForm.amount);
        if (!isNaN(amt) && amt < 0) {
            setInlineRemAmountError('Expected amount cannot be negative.');
            isSavingInlineRemRef.current = false;
            return;
        }

        if (editingRemId) {
            updateReminderMutation.mutate(
                { ...inlineRemForm, person_id: selectedPersonId, id: editingRemId },
                {
                    onSettled: () => {
                        isSavingInlineRemRef.current = false;
                    }
                }
            );
        } else {
            createReminderMutation.mutate(
                { ...inlineRemForm, person_id: selectedPersonId },
                {
                    onSuccess: () => {
                        setIsInlineRemOpen(false);
                        setInlineRemForm({ title: '', amount: '', due_date: new Date().toISOString().split('T')[0] });
                    },
                    onSettled: () => {
                        isSavingInlineRemRef.current = false;
                    }
                }
            );
        }
    };

    const handleDispatchAlert = async (e) => {
        if (e) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
        }

        if (isSubmitting || isDispatchingRef.current || isDispatching || createReminderMutation.isPending) return;

        setReminderAmountError('');
        if (!reminderForm.person_id) {
            return alert('Please select a target contact.');
        }
        if (!reminderForm.due_date) {
            return alert('Please select a maturity / due date.');
        }

        const amt = parseFloat(reminderForm.amount);
        if (!isNaN(amt) && amt < 0) {
            setReminderAmountError('Cap value cannot be negative.');
            return;
        }

        const selectedPerson = people.find(p => String(p.id) === String(reminderForm.person_id));

        const payload = {
            contact_id: reminderForm.person_id,
            person_id: reminderForm.person_id,
            target_contact: selectedPerson ? selectedPerson.name : 'Contact',
            person_name: selectedPerson ? selectedPerson.name : 'Contact',
            contact_phone: selectedPerson ? selectedPerson.phone : '',
            maturity_date: reminderForm.due_date,
            due_date: reminderForm.due_date,
            memo_label: reminderForm.title || 'Repayment Alert',
            title: reminderForm.title || 'Repayment Alert',
            claim_cap: !isNaN(amt) && amt >= 0 ? amt : 0,
            amount: !isNaN(amt) && amt >= 0 ? amt : 0,
            status: 'Pending'
        };

        setIsSubmitting(true);
        isDispatchingRef.current = true;
        setIsDispatching(true);

        try {
            await api.post('/people/repayment-alerts', payload);
            await fetchRepaymentAlerts();
            queryClient.invalidateQueries({ queryKey: ['people-reminders-all'] });
            if (payload.person_id) {
                queryClient.invalidateQueries({ queryKey: ['person-reminders', payload.person_id] });
            }
            setIsReminderModalOpen(false);
            setReminderForm({ person_id: '', title: '', amount: '', due_date: new Date().toISOString().split('T')[0], notes: '' });
            alert('Repayment alert dispatched successfully.');
        } catch (err) {
            console.error('Failed to dispatch repayment alert:', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to dispatch repayment alert');
        } finally {
            setIsSubmitting(false);
            isDispatchingRef.current = false;
            setIsDispatching(false);
        }
    };

    const renderAvatar = (name, size = 40) => {
        const firstLetter = (name || '?').trim().charAt(0).toUpperCase();
        let hash = 0;
        const str = name || '';
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hues = [145, 195, 220, 260, 310, 340, 25, 55];
        const hue = hues[Math.abs(hash) % hues.length];
        return (
            <div 
                className="w-10 h-10 rounded-2xl flex items-center justify-center font-black flex-shrink-0"
                style={{ 
                    width: `${size}px`, 
                    height: `${size}px`, 
                    borderRadius: '16px', 
                    background: `hsl(${hue}, 75%, 93%)`, 
                    color: `hsl(${hue}, 75%, 32%)`, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    fontWeight: '900', 
                    fontSize: `${Math.round(size * 0.45)}px`,
                    fontFamily: "'Outfit', 'Inter', sans-serif",
                    flexShrink: 0
                }}
            >
                {firstLetter}
            </div>
        );
    };

    const formatCurr = (val) => {
        return formatCurrency(val);
    };

    const uniqueGroups = useMemo(() => {
        const groups = new Set(['Family', 'Friends', 'Clients', 'Vendors', 'Staff']);
        people.forEach(p => {
            if (p.relationship) groups.add(p.relationship);
        });
        return Array.from(groups);
    }, [people]);

    // Live counts for relationship filter pills
    const roleCounts = useMemo(() => {
        const counts = { All: people.length, Suppliers: 0, Customers: 0, Relatives: 0, Friends: 0, Colleagues: 0, Business: 0, Others: 0 };
        people.forEach(p => {
            const r = (p.role_type || p.relationship || '').toLowerCase().trim();
            if (r === 'supplier') counts.Suppliers++;
            else if (r === 'customer') counts.Customers++;
            else if (['relative', 'family'].includes(r)) counts.Relatives++;
            else if (r === 'friend') counts.Friends++;
            else if (r === 'colleague') counts.Colleagues++;
            else if (r === 'business') counts.Business++;
            else counts.Others++;
        });
        return counts;
    }, [people]);

    const filteredPeople = useMemo(() => {
        return people.filter(p => {
            const matchesSearch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                                  (p.company || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                                  (p.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                                  (p.phone || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchesGroup = groupFilter === 'All' || p.relationship === groupFilter;
            const meta = getContactMeta(p.contact_info);
            const matchesStatus = statusFilter === 'All' || meta.status === statusFilter;

            let matchesRelationship = true;
            if (relationshipFilter !== 'All') {
                const r = (p.role_type || p.relationship || '').toLowerCase().trim();
                if (relationshipFilter === 'Suppliers') matchesRelationship = r === 'supplier';
                else if (relationshipFilter === 'Customers') matchesRelationship = r === 'customer';
                else if (relationshipFilter === 'Relatives') matchesRelationship = ['relative', 'family'].includes(r);
                else if (relationshipFilter === 'Friends') matchesRelationship = r === 'friend';
                else if (relationshipFilter === 'Colleagues') matchesRelationship = r === 'colleague';
                else if (relationshipFilter === 'Business') matchesRelationship = r === 'business';
                else if (relationshipFilter === 'Others') matchesRelationship = !['supplier', 'customer', 'relative', 'family', 'friend', 'colleague', 'business'].includes(r);
            }

            return matchesSearch && matchesGroup && matchesStatus && matchesRelationship;
        });
    }, [people, searchTerm, groupFilter, statusFilter, relationshipFilter]);

    const filteredTx = useMemo(() => {
        return transactions
            .filter(t =>
                (t.person_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (t.description || '').toLowerCase().includes(searchTerm.toLowerCase())
            )
            .sort((a, b) => {
                const dateA = new Date(a.date || a.execution_date || a.updatedAt || a.updated_at || a.createdAt || a.created_at || 0).getTime();
                const dateB = new Date(b.date || b.execution_date || b.updatedAt || b.updated_at || b.createdAt || b.created_at || 0).getTime();
                if (dateB !== dateA) return dateB - dateA;
                return (Number(b.id) || 0) - (Number(a.id) || 0);
            });
    }, [transactions, searchTerm]);

    return (
        <div style={{ padding: '1.25rem 1.5rem', background: '#F0F9F4', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)' }}>
                            <Users size={22} />
                        </div>
                        <h1 style={{ fontSize: '2rem', fontWeight: '850', color: '#064E3B', letterSpacing: '-0.02em' }}>People Network & Escrow</h1>
                    </div>
                    <p style={{ color: '#475569', fontSize: '1.05rem', fontWeight: '500' }}>Track peer-to-peer relationships, log personal advances, track friendly loans, and set ledger alerts.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                        onClick={() => setIsTxModalOpen(true)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.85rem 1.25rem', borderRadius: '14px', background: 'white', color: '#1B6B3A', border: '1px solid #DCF2E4', fontWeight: '700', cursor: 'pointer', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}
                    >
                        <ArrowLeftRight size={16} /> Log Transaction
                    </button>
                    <button 
                        onClick={() => {
                            setEditingContactId(null);
                            setContactForm({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '', contact_info: '', initial_exposure: '', exposure_type: 'receivable' });
                            setContactEmailError('');
                            setContactPhoneError('');
                            setIsContactModalOpen(true);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.85rem 1.25rem', borderRadius: '14px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '700', cursor: 'pointer', boxShadow: '0 10px 20px rgba(27, 107, 58, 0.25)' }}
                    >
                        <Plus size={16} /> Add People Contact
                    </button>
                </div>
            </div>

            {/* Receivables & Payables Summary (Compact Minimized Strip) */}
            {(() => {
                const recPct = summary.totalReceivables > 0 ? Math.min(100, Math.round((summary.totalReceivablesCollected / summary.totalReceivables) * 100)) : 0;
                const payPct = summary.totalPayables > 0 ? Math.min(100, Math.round((summary.totalPayablesPaid / summary.totalPayables) * 100)) : 0;

                return (
                    <div 
                        className="shrink-0 w-full"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                            gap: '0.75rem',
                            marginBottom: '1rem',
                            maxWidth: '64rem'
                        }}
                    >
                        {/* Compact Receivables Card */}
                        <div 
                            style={{
                                background: '#FFFFFF',
                                borderRadius: '12px',
                                border: '1px solid #E2E8F0',
                                padding: '0.75rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                position: 'relative',
                                overflow: 'hidden',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                <div style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '10px',
                                    background: '#ECFDF5',
                                    color: '#059669',
                                    border: '1px solid #A7F3D0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <TrendingUp size={18} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                            To Receive
                                        </span>
                                        <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#047857', background: '#ECFDF5', border: '1px solid #D1FAE5', padding: '1px 6px', borderRadius: '999px' }}>
                                            {recPct}% Collected
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#065F46', letterSpacing: '-0.02em', lineHeight: '1.2', marginTop: '2px' }}>
                                        {formatCurr(summary.outstandingReceivables)}
                                    </div>
                                </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0, borderLeft: '1px solid #F1F5F9', paddingLeft: '0.75rem' }}>
                                <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '600' }}>
                                    Total: <strong style={{ color: '#1E293B', fontWeight: '800' }}>{formatCurr(summary.totalReceivables)}</strong>
                                </div>
                                <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: '600', marginTop: '2px' }}>
                                    Received: <strong style={{ fontWeight: '800' }}>{formatCurr(summary.totalReceivablesCollected)}</strong>
                                </div>
                            </div>

                            {/* Slim bottom progress indicator */}
                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: '#F1F5F9' }}>
                                <div style={{
                                    height: '100%',
                                    width: `${recPct}%`,
                                    background: 'linear-gradient(90deg, #10B981, #059669)',
                                    transition: 'width 0.4s ease'
                                }} />
                            </div>
                        </div>

                        {/* Compact Payables Card */}
                        <div 
                            style={{
                                background: '#FFFFFF',
                                borderRadius: '12px',
                                border: '1px solid #E2E8F0',
                                padding: '0.75rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                position: 'relative',
                                overflow: 'hidden',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                <div style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '10px',
                                    background: '#FEF2F2',
                                    color: '#DC2626',
                                    border: '1px solid #FECACA',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <TrendingDown size={18} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                            To Pay
                                        </span>
                                        <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#B91C1C', background: '#FEF2F2', border: '1px solid #FEE2E2', padding: '1px 6px', borderRadius: '999px' }}>
                                            {payPct}% Settled
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#991B1B', letterSpacing: '-0.02em', lineHeight: '1.2', marginTop: '2px' }}>
                                        {formatCurr(summary.outstandingPayables)}
                                    </div>
                                </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0, borderLeft: '1px solid #F1F5F9', paddingLeft: '0.75rem' }}>
                                <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '600' }}>
                                    Total: <strong style={{ color: '#1E293B', fontWeight: '800' }}>{formatCurr(summary.totalPayables)}</strong>
                                </div>
                                <div style={{ fontSize: '0.7rem', color: '#DC2626', fontWeight: '600', marginTop: '2px' }}>
                                    Paid: <strong style={{ fontWeight: '800' }}>{formatCurr(summary.totalPayablesPaid)}</strong>
                                </div>
                            </div>

                            {/* Slim bottom progress indicator */}
                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: '#F1F5F9' }}>
                                <div style={{
                                    height: '100%',
                                    width: `${payPct}%`,
                                    background: 'linear-gradient(90deg, #F87171, #DC2626)',
                                    transition: 'width 0.4s ease'
                                }} />
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Incoming Connection & Financial Group Requests Banner */}
            {((incomingRequests && incomingRequests.length > 0) || (groupIncomingRequests && groupIncomingRequests.length > 0)) && activeTab !== 'requests' && (
                <div style={{
                    marginBottom: '1.25rem',
                    padding: '1.25rem',
                    borderRadius: '18px',
                    background: 'linear-gradient(135deg, #EFF6FF 0%, #F8FAFC 100%)',
                    border: '1.5px solid #BFDBFE',
                    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.08)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#DBEAFE', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <UserPlus size={18} />
                            </div>
                            <div>
                                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '850', color: '#1E3A8A' }}>
                                    Pending Invitations ({((incomingRequests?.length || 0) + (groupIncomingRequests?.length || 0))})
                                </h4>
                                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B' }}>
                                    {incomingRequests.length > 0 ? `${incomingRequests.length} contact request(s)` : ''}
                                    {incomingRequests.length > 0 && groupIncomingRequests.length > 0 ? ' and ' : ''}
                                    {groupIncomingRequests.length > 0 ? `${groupIncomingRequests.length} financial group invitation(s)` : ''} sent to your @bnxmail.com address.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => setActiveTab('requests')}
                            style={{
                                border: 'none',
                                background: '#DBEAFE',
                                color: '#1E40AF',
                                padding: '0.35rem 0.85rem',
                                borderRadius: '999px',
                                fontSize: '0.75rem',
                                fontWeight: '800',
                                cursor: 'pointer'
                            }}
                        >
                            Review All ({((incomingRequests?.length || 0) + (groupIncomingRequests?.length || 0))})
                        </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '0.85rem' }}>
                        {/* Direct Contacts requests */}
                        {incomingRequests.slice(0, 2).map(req => (
                            <div key={`contact-${req.id}`} style={{
                                background: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                                borderRadius: '14px',
                                padding: '0.85rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '1rem',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                                flexWrap: 'wrap'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: '1 1 200px' }}>
                                    <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#004aad', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.9rem', flexShrink: 0 }}>
                                        {(req.requester_username || req.requester_business_name || 'U').charAt(0).toUpperCase()}
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                            <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#0F172A', whiteSpace: 'nowrap' }}>
                                                {req.requester_username || req.requester_business_name || 'Network Contact'}
                                            </p>
                                            {req.role_type && (
                                                <span style={{ padding: '0.1rem 0.4rem', borderRadius: '4px', background: '#FEF3C7', color: '#B45309', fontSize: '0.65rem', fontWeight: '800', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                                                    {req.role_type}
                                                </span>
                                            )}
                                        </div>
                                        <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px', wordBreak: 'break-all' }} title={req.requester_email}>
                                            <Mail size={11} style={{ flexShrink: 0, color: '#004aad' }} /> 
                                            <span style={{ fontWeight: '600', color: '#334155' }}>{req.requester_email}</span>
                                        </p>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0, whiteSpace: 'nowrap' }}>
                                    <button
                                        onClick={() => respondRequestMutation.mutate({ id: req.id, action: 'accept', role_type: req.role_type })}
                                        disabled={respondRequestMutation.isPending}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            border: 'none',
                                            background: '#10B981',
                                            color: '#FFFFFF',
                                            padding: '0.45rem 0.85rem',
                                            borderRadius: '8px',
                                            fontSize: '0.75rem',
                                            fontWeight: '750',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        <Check size={13} /> Accept
                                    </button>
                                    <button
                                        onClick={() => respondRequestMutation.mutate({ id: req.id, action: 'reject' })}
                                        disabled={respondRequestMutation.isPending}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            border: '1px solid #E2E8F0',
                                            background: '#FFFFFF',
                                            color: '#EF4444',
                                            padding: '0.45rem 0.75rem',
                                            borderRadius: '8px',
                                            fontSize: '0.75rem',
                                            fontWeight: '700',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        <X size={13} /> Decline
                                    </button>
                                </div>
                            </div>
                        ))}

                        {/* Group invitations */}
                        {groupIncomingRequests.slice(0, 2).map(req => (
                            <div key={`group-${req.membership_id}`} style={{
                                background: '#FFFFFF',
                                border: '1.5px solid #E0E7FF',
                                borderRadius: '14px',
                                padding: '0.85rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#4F46E5', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.85rem', flexShrink: 0 }}>
                                        <FolderKanban size={18} />
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                            <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {req.group_name}
                                            </p>
                                            <span style={{ padding: '0.1rem 0.4rem', borderRadius: '4px', background: '#EEF2FF', color: '#4338CA', fontSize: '0.65rem', fontWeight: '800', textTransform: 'capitalize' }}>
                                                {req.group_type || 'Group'}
                                            </span>
                                            <span style={{ padding: '0.1rem 0.45rem', borderRadius: '4px', background: '#F1F5F9', color: '#475569', fontSize: '0.65rem', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                <Users size={10} /> {req.member_count || 1} {req.member_count === 1 ? 'member' : 'members'}
                                            </span>
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748B' }}>
                                            Invited by {req.inviter_business_name || req.inviter_username || req.inviter_email} • {req.member_count || 1} current {req.member_count === 1 ? 'member' : 'members'} in group
                                        </p>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                                    <button
                                        onClick={() => respondGroupRequestMutation.mutate({ membershipId: req.membership_id, action: 'accept' })}
                                        disabled={respondGroupRequestMutation.isPending}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            border: 'none',
                                            background: '#4F46E5',
                                            color: '#FFFFFF',
                                            padding: '0.45rem 0.75rem',
                                            borderRadius: '8px',
                                            fontSize: '0.75rem',
                                            fontWeight: '750',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <Check size={13} /> Join
                                    </button>
                                    <button
                                        onClick={() => respondGroupRequestMutation.mutate({ membershipId: req.membership_id, action: 'reject' })}
                                        disabled={respondGroupRequestMutation.isPending}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            border: '1px solid #E2E8F0',
                                            background: '#FFFFFF',
                                            color: '#EF4444',
                                            padding: '0.45rem 0.65rem',
                                            borderRadius: '8px',
                                            fontSize: '0.75rem',
                                            fontWeight: '700',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <X size={13} /> Decline
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Tabs Row & Global Tools */}
            <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {[
                        { id: 'contacts', label: 'Contacts', icon: Users },
                        { id: 'groups', label: `Financial Groups ${groupsList && groupsList.length > 0 ? `(${groupsList.length})` : ''}`, icon: FolderKanban },
                        { 
                            id: 'requests', 
                            label: `Requests ${((incomingRequests?.length || 0) + (groupIncomingRequests?.length || 0)) > 0 ? `(${((incomingRequests?.length || 0) + (groupIncomingRequests?.length || 0))})` : ''}`, 
                            icon: UserPlus, 
                            badge: ((incomingRequests?.length || 0) + (groupIncomingRequests?.length || 0)) 
                        },
                        { id: 'transactions', label: 'Global Ledger', icon: ArrowLeftRight },
                        { id: 'reminders', label: 'Repayment Alerts', icon: Bell }
                    ].map(tab => (
                        <button 
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{ 
                                padding: '0.85rem 1.5rem', borderRadius: '14px', 
                                background: activeTab === tab.id ? '#064E3B' : 'white', 
                                color: activeTab === tab.id ? 'white' : '#475569',
                                border: '1px solid #E2E8F0', fontWeight: '700', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: '0.6rem',
                                boxShadow: activeTab === tab.id ? '0 8px 16px rgba(6, 78, 59, 0.15)' : 'none',
                                transition: 'all 0.2s',
                                position: 'relative'
                            }}
                        >
                            <tab.icon size={18} /> {tab.label}
                            {tab.badge > 0 && activeTab !== tab.id && (
                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#EF4444', position: 'absolute', top: '10px', right: '10px' }} />
                            )}
                        </button>
                    ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {activeTab === 'groups' && (
                        <button 
                            onClick={() => setIsCreateGroupModalOpen(true)}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem', borderRadius: '12px', background: '#064E3B', color: 'white', border: 'none', fontWeight: '750', cursor: 'pointer', flexShrink: 0, boxShadow: '0 4px 10px rgba(6, 78, 59, 0.2)' }}
                        >
                            <Plus size={16} /> New Financial Group
                        </button>
                    )}

                    {activeTab === 'contacts' && (
                        <select 
                            value={relationshipFilter} 
                            onChange={(e) => setRelationshipFilter(e.target.value)}
                            style={{ padding: '0.5rem 0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.82rem', fontWeight: '750', color: '#064E3B', outline: 'none', cursor: 'pointer' }}
                        >
                            <option value="All">All Relationships ({roleCounts.All})</option>
                            <option value="Suppliers">Suppliers ({roleCounts.Suppliers})</option>
                            <option value="Customers">Customers ({roleCounts.Customers})</option>
                            <option value="Relatives">Relatives / Family ({roleCounts.Relatives})</option>
                            <option value="Friends">Friends ({roleCounts.Friends})</option>
                            <option value="Colleagues">Colleagues ({roleCounts.Colleagues})</option>
                            <option value="Business">Business Partners ({roleCounts.Business})</option>
                            {roleCounts.Others > 0 && <option value="Others">Others ({roleCounts.Others})</option>}
                        </select>
                    )}

                    {activeTab === 'contacts' && activeConfig.partyGroup && (
                        <select 
                            value={groupFilter} 
                            onChange={(e) => setGroupFilter(e.target.value)}
                            style={{ padding: '0.5rem 0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.82rem', fontWeight: '700', color: '#475569', outline: 'none', cursor: 'pointer' }}
                        >
                            <option value="All">All Groups</option>
                            {uniqueGroups.map(g => (
                                <option key={g} value={g}>{g}</option>
                            ))}
                        </select>
                    )}

                    {activeTab === 'contacts' && activeConfig.partyStatus && (
                        <select 
                            value={statusFilter} 
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{ padding: '0.5rem 0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.82rem', fontWeight: '700', color: '#475569', outline: 'none', cursor: 'pointer' }}
                        >
                            <option value="All">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    )}

                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        background: '#FFF', 
                        border: '1px solid #E2E8F0', 
                        borderRadius: '12px', 
                        padding: showSearch ? '0.5rem 1rem' : '0.5rem', 
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', 
                        width: showSearch ? '280px' : '40px', 
                        height: '40px',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                    }}>
                        <Search 
                            size={18} 
                            style={{ color: '#64748B', cursor: 'pointer', flexShrink: 0 }} 
                            onClick={() => setShowSearch(!showSearch)} 
                        />
                        <input 
                            type="text" 
                            placeholder={`Lookup ${activeTab === 'contacts' ? 'contacts...' : activeTab === 'groups' ? 'groups...' : activeTab === 'transactions' ? 'transactions...' : 'reminders...'}`} 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ 
                                border: 'none', 
                                outline: 'none', 
                                background: 'transparent', 
                                marginLeft: '0.75rem', 
                                width: '100%', 
                                fontSize: '0.9rem', 
                                color: '#1E293B',
                                display: showSearch ? 'block' : 'none'
                            }}
                            autoFocus={showSearch}
                        />
                    </div>
                    {activeTab === 'reminders' && (
                        <button 
                            onClick={() => setIsReminderModalOpen(true)}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.15rem', borderRadius: '12px', background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', fontWeight: '750', cursor: 'pointer', flexShrink: 0 }}
                        >
                            <Bell size={16} /> Dispatch Alert
                        </button>
                    )}
                </div>
            </div>

            {/* Quick Relationship Filter Pills for Contacts */}
            {activeTab === 'contacts' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem', overflowX: 'auto', paddingBottom: '0.2rem', scrollbarWidth: 'none', flexShrink: 0 }}>
                    {[
                        { id: 'All', label: 'All Contacts', count: roleCounts.All },
                        { id: 'Suppliers', label: 'Suppliers', count: roleCounts.Suppliers },
                        { id: 'Customers', label: 'Customers', count: roleCounts.Customers },
                        { id: 'Relatives', label: 'Relatives', count: roleCounts.Relatives },
                        { id: 'Friends', label: 'Friends', count: roleCounts.Friends },
                        { id: 'Colleagues', label: 'Colleagues', count: roleCounts.Colleagues },
                        { id: 'Business', label: 'Business', count: roleCounts.Business },
                        ...(roleCounts.Others > 0 ? [{ id: 'Others', label: 'Others', count: roleCounts.Others }] : [])
                    ].map(filter => {
                        const isSelected = relationshipFilter === filter.id;
                        return (
                            <button
                                key={filter.id}
                                type="button"
                                onClick={() => setRelationshipFilter(filter.id)}
                                style={{
                                    padding: '0.35rem 0.85rem',
                                    borderRadius: '999px',
                                    border: isSelected ? '1px solid #1B6B3A' : '1px solid #E2E8F0',
                                    background: isSelected ? '#1B6B3A' : '#FFFFFF',
                                    color: isSelected ? '#FFFFFF' : '#475569',
                                    fontSize: '0.78rem',
                                    fontWeight: '750',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    whiteSpace: 'nowrap',
                                    boxShadow: isSelected ? '0 2px 6px rgba(27, 107, 58, 0.2)' : 'none',
                                    transition: 'all 0.15s'
                                }}
                            >
                                <span>{filter.label}</span>
                                <span style={{
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '999px',
                                    fontSize: '0.68rem',
                                    fontWeight: '800',
                                    background: isSelected ? 'rgba(255,255,255,0.25)' : '#F1F5F9',
                                    color: isSelected ? '#FFFFFF' : '#64748B'
                                }}>
                                    {filter.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main Dynamic Content */}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
                <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', minHeight: 0 }}>
                    {/* TAB 1: Contacts List */}
                    {activeTab === 'contacts' && (
                        <table style={{ width: '100%', minWidth: '940px', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead 
                                columns={[
                                    { key: 'name', label: 'Profile Contact', placeholder: 'Name...', width: '240px' },
                                    { key: 'role_type', label: 'Classification', placeholder: 'Role...', width: '130px' },
                                    ...(activeConfig.partyGroup ? [{ key: 'relationship', label: 'Group', placeholder: 'Group...', width: '120px' }] : []),
                                    ...(activeConfig.partyStatus ? [{ key: 'status', label: 'Status', placeholder: 'Status...', width: '110px' }] : []),
                                    { key: 'company', label: 'Company / Link', placeholder: 'Company...', width: '140px' },
                                    { key: 'phone_email', label: 'Phone / Email', placeholder: 'Contact...', width: '190px' },
                                    { key: 'net_balance', label: 'Net Exposure', placeholder: 'Exposure...', align: 'right', width: '130px' },
                                    { key: '_actions', label: '', noFilter: true, width: '60px' }
                                ]} 
                                onFilterChange={setColFilters} 
                                thStyle={{ position: 'sticky', top: 0, zIndex: 10, background: '#FFF', padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}
                            />
                            <tbody>
                                {isPeopleLoading ? (
                                    <tr><td colSpan={10} style={{ padding: '4rem', textAlign: 'center', color: '#64748B' }}>Streaming network directory...</td></tr>
                                ) : filteredPeople
                                    .map(p => {
                                        const meta = getContactMeta(p.contact_info);
                                        return {
                                            ...p,
                                            status: p.status || meta.status || 'accepted',
                                            loyalty_points: meta.loyalty_points,
                                            phone_email: `${p.phone || ''} ${p.email || ''}`
                                        };
                                    })
                                    .filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).length === 0 ? (
                                    <tr><td colSpan={10} style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8' }}>Zero network contacts found. Start adding!</td></tr>
                                ) : filteredPeople
                                    .map(p => {
                                        const meta = getContactMeta(p.contact_info);
                                        return {
                                            ...p,
                                            status: p.status || meta.status || 'accepted',
                                            loyalty_points: meta.loyalty_points,
                                            phone_email: `${p.phone || ''} ${p.email || ''}`
                                        };
                                    })
                                    .filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {}))
                                    .sort((a, b) => {
                                        const aPinned = pinnedPeopleIds.includes(a.id);
                                        const bPinned = pinnedPeopleIds.includes(b.id);
                                        if (aPinned && !bPinned) return -1;
                                        if (!aPinned && bPinned) return 1;
                                        const dateA = new Date(a.updatedAt || a.updated_at || a.createdAt || a.created_at || a.date || 0).getTime();
                                        const dateB = new Date(b.updatedAt || b.updated_at || b.createdAt || b.created_at || b.date || 0).getTime();
                                        if (dateB !== dateA) return dateB - dateA;
                                        return (Number(b.id) || 0) - (Number(a.id) || 0);
                                    })
                                    .map((p) => {
                                        const meta = getContactMeta(p.contact_info);
                                        const netBal = parseFloat(p.net_balance || 0);
                                        const isPinned = pinnedPeopleIds.includes(p.id);
                                        return (
                                            <tr key={p.id} 
                                                className="hover:bg-slate-50 transition-colors cursor-pointer"
                                                style={{ borderBottom: '1px solid #F8FAFC', cursor: 'pointer', transition: 'background 0.15s', background: 'white' }} 
                                                onClick={() => setSelectedPersonId(p.id)}
                                                onMouseOver={(e) => { e.currentTarget.style.background = '#F8FAFC'; }}
                                                onMouseOut={(e) => { e.currentTarget.style.background = 'white'; }}
                                            >
                                            <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', whiteSpace: 'nowrap' }}>
                                                    <div style={{ position: 'relative', flexShrink: 0 }}>
                                                        {renderAvatar(p.name, 40)}
                                                        {isPinned && (
                                                            <div style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#004aad', color: 'white', borderRadius: '50%', width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                                                                <Pin size={10} style={{ transform: 'rotate(45deg)' }} />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div style={{ whiteSpace: 'nowrap' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}>
                                                            <p className="text-sm font-black text-gray-900" style={{ fontWeight: '900', color: '#111827', fontSize: '0.875rem', margin: 0, whiteSpace: 'nowrap' }}>{p.name}</p>
                                                            {p.status === 'pending' && (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#FEF3C7', color: '#B45309', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.65rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                                    <Clock size={10} /> Pending Request
                                                                </span>
                                                            )}
                                                            {p.status === 'accepted' && (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#ECFDF5', color: '#047857', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.65rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                                    <Check size={10} /> Connected
                                                                </span>
                                                            )}
                                                            {p.status === 'rejected' && (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#FEE2E2', color: '#DC2626', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.65rem', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                                                    <X size={10} /> Declined
                                                                </span>
                                                            )}
                                                        </div>
                                                        {activeConfig.payReminder && netBal !== 0 && (
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleSendWhatsAppReminder(p, netBal); }}
                                                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', border: 'none', background: '#ECFDF5', color: '#047857', padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.65rem', fontWeight: '750', marginTop: '4px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                            >
                                                                <MessageSquare size={11} /> Send Reminder
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                                                {(() => {
                                                    const role = (p.role_type || '').toLowerCase();
                                                    let bg = '#EFF6FF', col = '#1E40AF';
                                                    if (role === 'supplier') { bg = '#ECFDF5'; col = '#047857'; }
                                                    else if (role === 'customer') { bg = '#F0FDF4'; col = '#15803D'; }
                                                    else if (['relative', 'family'].includes(role)) { bg = '#FEF3C7'; col = '#B45309'; }
                                                    else if (role === 'colleague') { bg = '#F3E8FF'; col = '#7E22CE'; }
                                                    else if (role === 'friend') { bg = '#E0F2FE'; col = '#0369A1'; }
                                                    else if (role === 'business') { bg = '#EEF2FF'; col = '#4338CA'; }
                                                    return (
                                                        <span 
                                                            style={{ 
                                                                padding: '0.25rem 0.65rem', 
                                                                borderRadius: '8px', 
                                                                background: bg, 
                                                                color: col, 
                                                                fontWeight: '850', 
                                                                fontSize: '0.72rem', 
                                                                textTransform: 'uppercase', 
                                                                whiteSpace: 'nowrap', 
                                                                display: 'inline-block',
                                                                letterSpacing: '0.02em'
                                                            }}
                                                        >
                                                            {p.role_type}
                                                        </span>
                                                    );
                                                })()}
                                            </td>
                                            {activeConfig.partyGroup && (
                                                <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                                                    {p.relationship ? (
                                                        <span className="px-3 py-1 text-xs font-black rounded-xl inline-block" style={{ padding: '0.25rem 0.65rem', borderRadius: '8px', background: '#FEF3C7', color: '#D97706', fontWeight: '850', fontSize: '0.72rem', textTransform: 'uppercase', whiteSpace: 'nowrap', display: 'inline-block' }}>{p.relationship}</span>
                                                    ) : (
                                                        <span style={{ color: '#94A3B8', fontSize: '0.8rem' }}>None</span>
                                                    )}
                                                </td>
                                            )}
                                            {activeConfig.partyStatus && (
                                                <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                                                    <span className="px-3 py-1 text-xs font-black rounded-xl inline-block" style={{ padding: '0.25rem 0.65rem', borderRadius: '8px', background: meta.status === 'active' ? '#ECFDF5' : '#FEE2E2', color: meta.status === 'active' ? '#047857' : '#EF4444', fontWeight: '850', fontSize: '0.72rem', textTransform: 'uppercase', whiteSpace: 'nowrap', display: 'inline-block' }}>
                                                        {meta.status}
                                                    </span>
                                                </td>
                                            )}
                                            <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', color: '#64748B', fontWeight: '600', whiteSpace: 'nowrap' }}>{p.company || 'Individual'}</td>
                                            <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', color: '#475569', whiteSpace: 'nowrap' }}>
                                                <div style={{ fontSize: '0.85rem', fontWeight: '650', whiteSpace: 'nowrap' }}>{p.phone || 'N/A'}</div>
                                                <div style={{ fontSize: '0.75rem', color: '#94A3B8', whiteSpace: 'nowrap' }}>{p.email || ''}</div>
                                            </td>
                                            <td className="py-4 px-4" style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                <span className="text-sm font-black text-emerald-700" style={{ fontWeight: '900', fontSize: '0.875rem', color: netBal >= 0 ? '#047857' : '#EF4444', whiteSpace: 'nowrap', display: 'inline-block' }}>
                                                    {formatCurr(p.net_balance)}
                                                </span>
                                                <div style={{ fontSize: '0.7rem', color: '#94A3B8', fontWeight: '700', whiteSpace: 'nowrap' }}>{netBal >= 0 ? 'RECEIVABLE' : 'PAYABLE'}</div>
                                            </td>
                                            <td className="py-4 px-4" style={{ padding: '1rem 1rem', textAlign: 'right', position: 'relative' }}>
                                                <div style={{ display: 'inline-block', position: 'relative' }}>
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setActiveMenuId(activeMenuId === p.id ? null : p.id);
                                                        }}
                                                        style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', transition: 'color 0.2s', padding: '6px 12px', borderRadius: '8px' }}
                                                        onMouseOver={(e) => e.currentTarget.style.color = '#004aad'}
                                                        onMouseOut={(e) => e.currentTarget.style.color = '#94A3B8'}
                                                    >
                                                        <MoreVertical size={18} />
                                                    </button>
                                                    
                                                    {activeMenuId === p.id && (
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
                                                                    const next = pinnedPeopleIds.includes(p.id)
                                                                        ? pinnedPeopleIds.filter(id => id !== p.id)
                                                                        : [...pinnedPeopleIds, p.id];
                                                                    setPinnedPeopleIds(next);
                                                                    localStorage.setItem('cliks_pinned_people', JSON.stringify(next));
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
                                                                {isPinned ? 'Unpin Contact' : 'Pin to top'}
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setEditingContactId(p.id);
                                                                    const netBal = parseFloat(p.net_balance || 0);
                                                                    setContactForm({
                                                                        name: p.name || '',
                                                                        role_type: p.role_type || 'friend',
                                                                        phone: p.phone || '',
                                                                        email: p.email || '',
                                                                        company: p.company || '',
                                                                        relationship: p.relationship || '',
                                                                        contact_info: p.contact_info || JSON.stringify({ status: 'active', loyalty_points: 0 }),
                                                                        initial_exposure: Math.abs(netBal) > 0 ? String(Math.abs(netBal)) : '',
                                                                        exposure_type: netBal < 0 ? 'payable' : 'receivable'
                                                                    });
                                                                    setIsContactModalOpen(true);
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
                                                                <Edit2 size={14} style={{ color: '#64748B' }} />
                                                                Edit Profile
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleDeleteContact(p.id);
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
                                                                Delete Contact
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}

                    {/* TAB: Financial Groups */}
                    {activeTab === 'groups' && (
                        <div style={{ padding: '2rem' }}>
                            <div style={{ marginBottom: '1.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <FolderKanban size={22} style={{ color: '#064E3B' }} /> Financial Groups & Syndicates
                                    </h3>
                                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#64748B' }}>
                                        Collaborative ledgers, joint business pools, and shared credit circles with verified @bnxmail.com partners.
                                    </p>
                                </div>
                                <div style={{ display: 'flex', gap: '0.75rem' }}>
                                    <button
                                        onClick={() => setIsCreateGroupModalOpen(true)}
                                        style={{
                                            padding: '0.65rem 1.25rem',
                                            borderRadius: '12px',
                                            background: '#064E3B',
                                            color: 'white',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            boxShadow: '0 4px 12px rgba(6, 78, 59, 0.2)'
                                        }}
                                    >
                                        <Plus size={16} /> Create Group
                                    </button>
                                </div>
                            </div>

                            {groupsList.length === 0 ? (
                                <div style={{ padding: '4rem 2rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '24px', border: '1.5px dashed #CBD5E1' }}>
                                    <div style={{ width: '56px', height: '56px', borderRadius: '20px', background: '#ECFDF5', color: '#065F46', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                                        <FolderKanban size={28} />
                                    </div>
                                    <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>No Financial Groups Yet</h4>
                                    <p style={{ margin: '0.5rem 0 1.5rem', fontSize: '0.85rem', color: '#64748B', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                                        Create a joint syndicate, savings circle, or project outlay pool. Invite partners using their @bnxmail.com address.
                                    </p>
                                    <button
                                        onClick={() => setIsCreateGroupModalOpen(true)}
                                        style={{
                                            padding: '0.75rem 1.5rem',
                                            borderRadius: '12px',
                                            background: '#064E3B',
                                            color: 'white',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <Plus size={16} /> Create Your First Group
                                    </button>
                                </div>
                            ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.5rem' }}>
                                    {groupsList.filter(group => {
                                        const q = (searchTerm || '').trim().toLowerCase();
                                        if (!q) return true;
                                        return (
                                            (group.name || '').toLowerCase().includes(q) ||
                                            (group.description || '').toLowerCase().includes(q) ||
                                            (group.group_type || '').toLowerCase().includes(q)
                                        );
                                    }).map(group => {
                                        const typeColor = 
                                            group.group_type === 'syndicate' ? { bg: '#EFF6FF', text: '#1E40AF', border: '#DBEAFE' } :
                                            group.group_type === 'pool' ? { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' } :
                                            group.group_type === 'credit' ? { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' } :
                                            { bg: '#F5F3FF', text: '#5B21B6', border: '#DDD6FE' };

                                        const progressPercent = group.target_amount > 0 
                                            ? Math.min(100, Math.round((group.total_contributed / group.target_amount) * 100))
                                            : null;

                                        return (
                                            <div key={group.id} style={{
                                                background: '#FFFFFF',
                                                borderRadius: '20px',
                                                border: '1.5px solid #E2E8F0',
                                                padding: '1.5rem',
                                                boxShadow: '0 4px 14px rgba(0,0,0,0.03)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                gap: '1.25rem',
                                                transition: 'all 0.2s',
                                                position: 'relative'
                                            }}>
                                                <div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                                                        <span style={{
                                                            padding: '0.25rem 0.65rem',
                                                            borderRadius: '8px',
                                                            background: typeColor.bg,
                                                            color: typeColor.text,
                                                            border: `1px solid ${typeColor.border}`,
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                            textTransform: 'uppercase'
                                                        }}>
                                                            {group.group_type === 'syndicate' ? 'Business Syndicate' :
                                                             group.group_type === 'pool' ? 'Contribution Pool' :
                                                             group.group_type === 'credit' ? 'Credit Circle' : 'Project Outlays'}
                                                        </span>
                                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                            <Users size={12} /> {group.member_count} active
                                                            {group.pending_member_count > 0 && (
                                                                <span style={{ color: '#D97706', marginLeft: '4px' }}>
                                                                    ({group.pending_member_count} pending)
                                                                </span>
                                                            )}
                                                        </span>
                                                    </div>

                                                    <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#0F172A' }}>
                                                        {group.name}
                                                    </h4>
                                                    {group.description && (
                                                        <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.8rem', color: '#64748B', lineHeight: '1.3' }}>
                                                            {group.description}
                                                        </p>
                                                    )}

                                                    {/* Progress bar for pools */}
                                                    {progressPercent !== null && (
                                                        <div style={{ marginTop: '1rem', padding: '0.85rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #F1F5F9' }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem' }}>
                                                                <span>Pool Goal ({formatCurr(group.target_amount)})</span>
                                                                <span style={{ color: '#065F46' }}>{progressPercent}%</span>
                                                            </div>
                                                            <div style={{ width: '100%', height: '6px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                                                <div style={{ width: `${progressPercent}%`, height: '100%', background: '#10B981', borderRadius: '999px' }} />
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Metrics breakdown */}
                                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '1rem' }}>
                                                        <div style={{ padding: '0.65rem 0.85rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                                            <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Contributed</p>
                                                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.9rem', fontWeight: '900', color: '#065F46' }}>{formatCurr(group.total_contributed)}</p>
                                                        </div>
                                                        <div style={{ padding: '0.65rem 0.85rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                                            <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Expenses</p>
                                                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.9rem', fontWeight: '900', color: '#991B1B' }}>{formatCurr(group.total_expenses)}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedGroupId(group.id);
                                                            setGroupActiveSubTab('balances');
                                                        }}
                                                        style={{
                                                            flex: 1,
                                                            padding: '0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            background: '#064E3B',
                                                            color: 'white',
                                                            border: 'none',
                                                            fontWeight: '800',
                                                            fontSize: '0.85rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px'
                                                        }}
                                                    >
                                                        <FolderKanban size={14} /> Open Ledger
                                                    </button>
                                                    {group.my_role === 'admin' && (
                                                        <button
                                                            onClick={async () => {
                                                                if (await window.confirm(`Delete "${group.name}"? All group records and balances will be removed.`)) {
                                                                    deleteGroupMutation.mutate(group.id);
                                                                }
                                                            }}
                                                            style={{
                                                                padding: '0.65rem',
                                                                borderRadius: '10px',
                                                                background: '#FFF',
                                                                color: '#EF4444',
                                                                border: '1.5px solid #FECACA',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center'
                                                            }}
                                                            title="Delete Group"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB: Connection & Financial Group Requests */}
                    {activeTab === 'requests' && (
                        <div style={{ padding: '2rem' }}>
                            <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900', color: '#0F172A' }}>Incoming Requests & Invitations</h3>
                                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#64748B' }}>
                                        Contact connections and financial group invitations sent to your @bnxmail.com address.
                                    </p>
                                </div>
                                <span style={{ padding: '0.35rem 0.85rem', borderRadius: '999px', background: '#DBEAFE', color: '#1D4ED8', fontWeight: '800', fontSize: '0.8rem' }}>
                                    {incomingRequests.length + groupIncomingRequests.length} Pending
                                </span>
                            </div>

                            {/* Section 1: Financial Group Invitations */}
                            {groupIncomingRequests && groupIncomingRequests.length > 0 && (
                                <div style={{ marginBottom: '2.5rem' }}>
                                    <h4 style={{ fontSize: '0.95rem', fontWeight: '850', color: '#1E3A8A', margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <FolderKanban size={18} /> Financial Group Invitations ({groupIncomingRequests.length})
                                    </h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem' }}>
                                        {groupIncomingRequests.map((req) => (
                                            <div key={`group-invite-${req.membership_id}`} style={{
                                                background: '#FFFFFF',
                                                borderRadius: '18px',
                                                border: '1.5px solid #BFDBFE',
                                                padding: '1.5rem',
                                                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.05)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                gap: '1rem'
                                            }}>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                                                        <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#4F46E5', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                            <FolderKanban size={24} />
                                                        </div>
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '900', color: '#0F172A' }}>
                                                                    {req.group_name}
                                                                </h4>
                                                                <span style={{ padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#EEF2FF', color: '#4338CA', fontSize: '0.68rem', fontWeight: '800', textTransform: 'capitalize' }}>
                                                                    {req.group_type || 'Syndicate'}
                                                                </span>
                                                            </div>
                                                            {req.group_description && (
                                                                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                                                                    {req.group_description}
                                                                </p>
                                                            )}
                                                            <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.78rem', color: '#475569' }}>
                                                                Invited by: <strong>{req.inviter_business_name || req.inviter_username || 'Admin'}</strong> ({req.inviter_email})
                                                            </p>
                                                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                                                                <span style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#F1F5F9', color: '#1E293B', fontSize: '0.7rem', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                    <Users size={12} /> {req.member_count || 1} {req.member_count === 1 ? 'Group Member' : 'Group Members'}
                                                                </span>
                                                                <span style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#F1F5F9', color: '#334155', fontSize: '0.7rem', fontWeight: '800' }}>
                                                                    Role: {req.invited_role?.toUpperCase()}
                                                                </span>
                                                                {req.target_amount > 0 && (
                                                                    <span style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#ECFDF5', color: '#065F46', fontSize: '0.7rem', fontWeight: '800' }}>
                                                                        Pool Goal: {formatCurr(req.target_amount)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
                                                    <button
                                                        onClick={() => respondGroupRequestMutation.mutate({ membershipId: req.membership_id, action: 'accept' })}
                                                        disabled={respondGroupRequestMutation.isPending}
                                                        style={{
                                                            flex: 1,
                                                            padding: '0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            background: '#4F46E5',
                                                            color: 'white',
                                                            border: 'none',
                                                            fontWeight: '800',
                                                            fontSize: '0.85rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px'
                                                        }}
                                                    >
                                                        <Check size={14} /> Join Group
                                                    </button>
                                                    <button
                                                        onClick={() => respondGroupRequestMutation.mutate({ membershipId: req.membership_id, action: 'reject' })}
                                                        disabled={respondGroupRequestMutation.isPending}
                                                        style={{
                                                            padding: '0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            background: '#FFFFFF',
                                                            color: '#EF4444',
                                                            border: '1.5px solid #FECACA',
                                                            fontWeight: '800',
                                                            fontSize: '0.85rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px'
                                                        }}
                                                    >
                                                        <X size={14} /> Decline
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Section 2: Direct Contact Requests */}
                            <div>
                                <h4 style={{ fontSize: '0.95rem', fontWeight: '850', color: '#0F172A', margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <UserPlus size={18} /> Direct Contact Requests ({incomingRequests.length})
                                </h4>

                                {incomingRequests.length === 0 && groupIncomingRequests.length === 0 ? (
                                    <div style={{ padding: '4rem 2rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '20px', border: '1px dashed #CBD5E1' }}>
                                        <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: '#E2E8F0', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                                            <UserPlus size={24} />
                                        </div>
                                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#334155' }}>No Pending Requests</h4>
                                        <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.85rem', color: '#94A3B8' }}>
                                            When someone adds your @bnxmail.com address or invites you to a financial group, you can accept or decline here.
                                        </p>
                                    </div>
                                ) : incomingRequests.length === 0 ? (
                                    <p style={{ fontSize: '0.85rem', color: '#94A3B8', margin: 0 }}>No direct contact requests pending.</p>
                                ) : (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem' }}>
                                        {incomingRequests.map((req) => (
                                            <div key={req.id} style={{
                                                background: '#FFFFFF',
                                                borderRadius: '18px',
                                                border: '1.5px solid #E2E8F0',
                                                padding: '1.5rem',
                                                boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                gap: '1rem'
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                                                    <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: '#004aad', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '1.1rem', flexShrink: 0 }}>
                                                        {(req.requester_username || req.requester_business_name || 'U').charAt(0).toUpperCase()}
                                                    </div>
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '900', color: '#0F172A' }}>
                                                            {req.requester_username || req.requester_business_name || 'Network Member'}
                                                        </h4>
                                                        <p style={{ margin: '0.2rem 0', fontSize: '0.8rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', wordBreak: 'break-all', fontWeight: '600' }} title={req.requester_email}>
                                                            <Mail size={12} style={{ flexShrink: 0, color: '#004aad' }} /> {req.requester_email}
                                                        </p>
                                                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                                                            <span style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#EFF6FF', color: '#1E40AF', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>
                                                                {req.role_type || 'Contact'}
                                                            </span>
                                                            <span style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#FEF3C7', color: '#92400E', fontSize: '0.7rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                                <Clock size={10} /> Pending
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
                                                    <button
                                                        onClick={() => respondRequestMutation.mutate({ id: req.id, action: 'accept', role_type: req.role_type })}
                                                        disabled={respondRequestMutation.isPending}
                                                        style={{
                                                            flex: 1,
                                                            padding: '0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            background: '#10B981',
                                                            color: 'white',
                                                            border: 'none',
                                                            fontWeight: '800',
                                                            fontSize: '0.85rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px',
                                                            boxShadow: '0 2px 6px rgba(16, 185, 129, 0.2)'
                                                        }}
                                                    >
                                                        <Check size={14} /> Accept Request
                                                    </button>
                                                    <button
                                                        onClick={() => respondRequestMutation.mutate({ id: req.id, action: 'reject' })}
                                                        disabled={respondRequestMutation.isPending}
                                                        style={{
                                                            padding: '0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            background: '#FFFFFF',
                                                            color: '#EF4444',
                                                            border: '1.5px solid #FECACA',
                                                            fontWeight: '800',
                                                            fontSize: '0.85rem',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px'
                                                        }}
                                                    >
                                                        <X size={14} /> Decline
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 2: Transactions Ledger */}
                    {activeTab === 'transactions' && (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead 
                                columns={[
                                    { key: 'date', label: 'Execution Date', placeholder: 'Date...' },
                                    { key: 'person_name', label: 'Network Contact', placeholder: 'Contact...' },
                                    { key: 'description', label: 'Activity Description', placeholder: 'Description...' },
                                    { key: 'type', label: 'Classification', placeholder: 'Type...' },
                                    { key: 'bill_url', label: 'Proof / Bill', placeholder: 'Proof...' },
                                    { key: 'amount', label: 'Ledger Flow', placeholder: 'Flow...', align: 'right' },
                                    { key: '_actions', label: '', noFilter: true }
                                ]} 
                                onFilterChange={setColFilters} 
                                thStyle={{ position: 'sticky', top: 0, zIndex: 10, background: '#FFF', padding: '1.25rem 2rem' }}
                            />
                            <tbody>
                                {isTxLoading ? (
                                    <tr><td colSpan={7} style={{ padding: '4rem', textAlign: 'center', color: '#64748B' }}>Accessing Ledger Database...</td></tr>
                                ) : filteredTx.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).length === 0 ? (
                                    <tr><td colSpan={7} style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8' }}>No logged P2P activities found.</td></tr>
                                ) : filteredTx.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((t) => (
                                    <tr key={t.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1.5rem 2rem', color: '#64748B', fontWeight: '600' }}>{new Date(t.date).toLocaleDateString('en-IN')}</td>
                                        <td style={{ padding: '1.5rem 2rem', fontWeight: '800', color: '#1E293B' }}>{t.person_name}</td>
                                        <td style={{ padding: '1.5rem 2rem', color: '#475569', fontWeight: '600' }}>{t.description || '-'}</td>
                                        <td style={{ padding: '1.5rem 2rem' }}>
                                            <span style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', background: t.type === 'lent' ? '#ECFDF5' : '#FEF2F2', color: t.type === 'lent' ? '#059669' : '#DC2626', fontWeight: '800', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                                                {t.type}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1.5rem 2rem' }}>
                                            {t.bill_url ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setProofModalUrl(t.bill_url);
                                                        setProofModalTitle(`Payment Proof — ${t.person_name} (${new Date(t.date).toLocaleDateString('en-IN')})`);
                                                    }}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '0.35rem 0.65rem',
                                                        borderRadius: '8px',
                                                        background: '#F0FDF4',
                                                        border: '1px solid #BBF7D0',
                                                        color: '#166534',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '750',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    <Paperclip size={13} />
                                                    View Proof
                                                </button>
                                            ) : (
                                                <span style={{ color: '#94A3B8', fontSize: '0.75rem', fontStyle: 'italic' }}>No proof</span>
                                            )}
                                        </td>
                                        <td style={{ padding: '1.5rem 2rem', textAlign: 'right', fontWeight: '900', fontSize: '1.1rem', color: t.type === 'lent' ? '#059669' : '#DC2626' }}>
                                            {t.type === 'lent' ? '+' : '-'}{formatCurr(t.amount)}
                                        </td>
                                        <td style={{ padding: '1.5rem 2rem', textAlign: 'right' }}>
                                            <button 
                                                onClick={async () => {
                                                    if (await window.confirm(`Delete this transaction (${t.person_name || 'Entry'})?`)) {
                                                        deleteTxMutation.mutate(t);
                                                    }
                                                }}
                                                style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
                                                title="Delete transaction"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    {/* TAB 3: Reminders & Tasks */}
                    {activeTab === 'reminders' && (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead 
                                columns={[
                                    { key: 'due_date', label: 'MATURITY / DUE DATE', placeholder: 'Due Date...' },
                                    { key: 'person_name', label: 'TARGET CONTACT', placeholder: 'Contact...' },
                                    { key: 'title', label: 'MEMO LABEL', placeholder: 'Memo...' },
                                    { key: 'amount', label: 'CLAIM CAP', placeholder: 'Claim...', align: 'right' },
                                    { key: '_actions', label: '', noFilter: true }
                                ]} 
                                onFilterChange={setColFilters} 
                                thStyle={{ position: 'sticky', top: 0, zIndex: 10, background: '#FFF', padding: '1.25rem 2rem' }}
                            />
                            <tbody>
                                {isRemindersLoading ? (
                                    <tr><td colSpan={5} style={{ padding: '4rem', textAlign: 'center', color: '#64748B' }}>Resolving dispatch statuses...</td></tr>
                                ) : displayAlerts.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).length === 0 ? (
                                    <tr><td colSpan={5} style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8' }}>Zero pending alerts scheduled.</td></tr>
                                ) : displayAlerts.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((r) => (
                                    <tr key={r.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1.5rem 2rem', color: '#E11D48', fontWeight: '800' }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                <Calendar size={14} />
                                                {new Date(r.maturity_date || r.due_date || r.maturityDate || r.date).toLocaleDateString('en-IN')}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1.5rem 2rem', fontWeight: '800', color: '#1E293B' }}>
                                            {r.target_contact || r.person_name}
                                            {Boolean(r.is_incoming) && (
                                                <span style={{ marginLeft: '8px', padding: '0.2rem 0.5rem', borderRadius: '6px', background: '#EFF6FF', color: '#2563EB', fontSize: '0.68rem', fontWeight: '800', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                                                    Incoming Alert
                                                </span>
                                            )}
                                        </td>
                                        <td style={{ padding: '1.5rem 2rem', color: '#475569', fontWeight: '650' }}>{r.memo_label || r.title}</td>
                                        <td style={{ padding: '1.5rem 2rem', textAlign: 'right', fontWeight: '900', color: '#0F172A' }}>{formatCurr(r.claim_cap !== undefined ? r.claim_cap : r.amount)}</td>
                                        <td style={{ padding: '1.5rem 2rem', textAlign: 'right' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px' }}>
                                                <button 
                                                    onClick={() => {
                                                        const phone = (r.contact_phone || '').replace(/\D/g, '');
                                                        const targetName = r.target_contact || r.person_name || 'Contact';
                                                        const capVal = formatCurr(r.claim_cap !== undefined ? r.claim_cap : r.amount);
                                                        const dueVal = new Date(r.maturity_date || r.due_date || r.date).toLocaleDateString('en-IN');
                                                        const msg = `Hi ${targetName}, friendly repayment reminder for "${r.memo_label || r.title || 'Settlement'}" of ${capVal} due on ${dueVal}. Sent via Cliks Business.`;
                                                        const cleanPhone = phone.length === 10 ? phone : (phone.startsWith('91') && phone.length === 12 ? phone.slice(2) : phone);
                                                        window.location.href = cleanPhone ? `sms:${cleanPhone}?body=${encodeURIComponent(msg)}` : `sms:?body=${encodeURIComponent(msg)}`;
                                                    }}
                                                    style={{ border: 'none', background: '#EFF6FF', padding: '0.45rem 0.65rem', borderRadius: '8px', color: '#1D4ED8', fontWeight: '800', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                                    title="Send alert via SMS"
                                                >
                                                    <MessageSquare size={13} />
                                                    SMS
                                                </button>
                                                <button 
                                                    onClick={() => handleSendAlertReminder(r)}
                                                    style={{ border: 'none', background: r.status === 'Dispatched' ? '#E0F2FE' : '#F0FDF4', padding: '0.45rem 0.65rem', borderRadius: '8px', color: r.status === 'Dispatched' ? '#0369A1' : '#1B6B3A', fontWeight: '800', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                                    title={r.status === 'Dispatched' ? 'Re-send alert via WhatsApp & Email' : 'Send alert via WhatsApp & Email'}
                                                >
                                                    <Send size={13} />
                                                    {r.status === 'Dispatched' ? 'WhatsApp (Re)' : 'WhatsApp'}
                                                </button>
                                                <button 
                                                    onClick={() => setAlertToDelete(r)}
                                                    style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', transition: 'color 0.15s' }}
                                                    onMouseOver={(e) => (e.currentTarget.style.color = '#EF4444')}
                                                    onMouseOut={(e) => (e.currentTarget.style.color = '#94A3B8')}
                                                    title="Delete reminder"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                                <button 
                                                    onClick={() => markReminderCompleted(r)}
                                                    style={{ background: 'none', border: 'none', color: '#10B981', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                                                    title="Mark alert as completed"
                                                >
                                                    <CheckCircle2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Modal 1: Add/Edit People Contact */}
            <AnimatePresence>
                {isContactModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>{editingContactId ? 'Edit Contact Profile' : 'Enroll New Contact'}</h3>
                                <button onClick={() => { setIsContactModalOpen(false); setEditingContactId(null); setContactForm({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '', contact_info: '', initial_exposure: '', exposure_type: 'receivable' }); }} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleSaveContact} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Full Identity Name <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input required placeholder="e.g., Rahul Dev" type="text" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Network Role</label>
                                        <select 
                                            value={['supplier', 'customer', 'relative', 'friend', 'family', 'colleague', 'business'].includes(contactForm.role_type) ? contactForm.role_type : 'others'} 
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setContactForm({ ...contactForm, role_type: val === 'others' ? '' : val });
                                            }} 
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                        >
                                            <option value="supplier">Supplier</option>
                                            <option value="customer">Customer</option>
                                            <option value="relative">Relative</option>
                                            <option value="friend">Friend</option>
                                            <option value="family">Family</option>
                                            <option value="colleague">Colleague</option>
                                            <option value="business">Business Partner</option>
                                            <option value="others">Others (Custom)</option>
                                        </select>
                                        {!['supplier', 'customer', 'relative', 'friend', 'family', 'colleague', 'business'].includes(contactForm.role_type) && (
                                            <input 
                                                placeholder="Specify custom role..." 
                                                type="text" 
                                                value={contactForm.role_type} 
                                                onChange={(e) => setContactForm({ ...contactForm, role_type: e.target.value })} 
                                                style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', marginTop: '0.5rem' }} 
                                                required
                                            />
                                        )}
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Company Label</label>
                                        <input placeholder="Dunder Mifflin" type="text" value={contactForm.company} onChange={(e) => setContactForm({ ...contactForm, company: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                    </div>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Phone Contact <span style={{ color: '#EF4444' }}>*</span></label>
                                        <input 
                                            required 
                                            maxLength={10} 
                                            placeholder="10 digits (e.g. 9876543210)" 
                                            type="text" 
                                            value={contactForm.phone} 
                                            onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                                setContactForm({ ...contactForm, phone: val });
                                                if (val.length === 10) {
                                                    const exists = people.some(p => {
                                                        if (editingContactId && String(p.id) === String(editingContactId)) return false;
                                                        return p.phone && p.phone.trim() === val;
                                                    });
                                                    if (exists) {
                                                        setContactPhoneError('A contact with this mobile number already exists.');
                                                    } else {
                                                        setContactPhoneError('');
                                                    }
                                                } else {
                                                    setContactPhoneError('');
                                                }
                                            }} 
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: contactPhoneError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none' }} 
                                        />
                                        {contactPhoneError && (
                                            <span style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: '700', marginTop: '0.3rem', display: 'block' }}>
                                                {contactPhoneError}
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                            E-Mail Address (bnxmail) <span style={{ color: '#EF4444' }}>*</span>
                                        </label>
                                        <input 
                                            required
                                            placeholder="username@bnxmail.com" 
                                            type="email" 
                                            value={contactForm.email} 
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setContactForm({ ...contactForm, email: val });
                                                if (val.trim()) {
                                                    const bnxmailRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
                                                    if (!bnxmailRegex.test(val.trim())) {
                                                        setContactEmailError('Only official @bnxmail.com domain emails are permitted.');
                                                    } else {
                                                        const cleanEmail = val.trim().toLowerCase();
                                                        const exists = people.some(p => {
                                                            if (editingContactId && String(p.id) === String(editingContactId)) return false;
                                                            return p.email && p.email.trim().toLowerCase() === cleanEmail;
                                                        });
                                                        if (exists) {
                                                            setContactEmailError('A contact with this email address already exists.');
                                                        } else {
                                                            setContactEmailError('');
                                                        }
                                                    }
                                                } else {
                                                    setContactEmailError('');
                                                }
                                            }} 
                                            onBlur={(e) => {
                                                const val = e.target.value.trim();
                                                if (val) {
                                                    const bnxmailRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
                                                    if (!bnxmailRegex.test(val)) {
                                                        setContactEmailError('Only official @bnxmail.com domain emails are permitted.');
                                                    }
                                                }
                                            }}
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: contactEmailError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none' }} 
                                        />
                                        <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '0.35rem' }}>
                                            <Mail size={12} /> Only @bnxmail.com accepted. Request will be sent for approval.
                                        </span>
                                        {contactEmailError && (
                                            <span style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: '700', marginTop: '0.3rem', display: 'block' }}>
                                                {contactEmailError}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                            Opening Net Exposure / Cost (₹)
                                        </label>
                                        <div style={{ position: 'relative' }}>
                                            <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', fontWeight: '700', color: '#64748B' }}>₹</span>
                                            <input 
                                                placeholder="0.00" 
                                                type="text" 
                                                value={contactForm.initial_exposure || ''} 
                                                onChange={(e) => {
                                                    const val = e.target.value.replace(/[^0-9.]/g, '');
                                                    setContactForm({ ...contactForm, initial_exposure: val });
                                                }} 
                                                style={{ width: '100%', padding: '0.85rem 0.85rem 0.85rem 1.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                            />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', color: '#94A3B8', marginTop: '0.25rem', display: 'block' }}>
                                            Initial ledger balance or pending exposure
                                        </span>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                            Exposure Type
                                        </label>
                                        <select 
                                            value={contactForm.exposure_type || 'receivable'} 
                                            onChange={(e) => setContactForm({ ...contactForm, exposure_type: e.target.value })} 
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                        >
                                            <option value="receivable">Receivable (To Receive)</option>
                                            <option value="payable">Payable (To Pay)</option>
                                        </select>
                                    </div>
                                </div>

                                {activeConfig.partyGroup && (
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Group</label>
                                        <select 
                                            value={contactForm.relationship || ''} 
                                            onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })}
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                        >
                                            <option value="">No Group</option>
                                            <option value="Family">Family</option>
                                            <option value="Friends">Friends</option>
                                            <option value="Clients">Clients</option>
                                            <option value="Vendors">Vendors</option>
                                            <option value="Staff">Staff</option>
                                            <option value="Consultants">Consultants</option>
                                        </select>
                                    </div>
                                )}

                                {activeConfig.partyStatus && (
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Status</label>
                                        <select 
                                            value={getContactMeta(contactForm.contact_info).status || 'active'} 
                                            onChange={(e) => {
                                                const meta = getContactMeta(contactForm.contact_info);
                                                setContactForm({ 
                                                    ...contactForm, 
                                                    contact_info: serializeContactMeta(e.target.value, 0)
                                                });
                                            }}
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                        >
                                            <option value="active">Active</option>
                                            <option value="inactive">Inactive</option>
                                        </select>
                                    </div>
                                )}

                                <button type="submit" disabled={createContactMutation.isPending || updateContactMutation.isPending} style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', marginTop: '0.5rem' }}>
                                    {editingContactId ? (updateContactMutation.isPending ? 'Updating Profile...' : 'Save Profile Changes') : (createContactMutation.isPending ? 'Saving Contact...' : 'Create Contact Node')}
                                </button>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 2: Log Escrow Transaction */}
            <AnimatePresence>
                {isTxModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Record Peer Transaction</h3>
                                <button onClick={() => setIsTxModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleSaveTx} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Target Network User</label>
                                    <select required value={txForm.person_id} onChange={(e) => setTxForm({ ...txForm, person_id: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}>
                                        <option value="">Select contact from registry...</option>
                                        {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Entry Direction</label>
                                        <select value={txForm.type} onChange={(e) => setTxForm({ ...txForm, type: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}>
                                            <option value="lent">I Lent Assets / Money</option>
                                            <option value="borrowed">I Borrowed Assets / Money</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Ledger Date</label>
                                        <input type="date" min="1900-01-01" max="2100-12-31" value={txForm.date} onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Value Cap Amount ({currency.symbol})</label>
                                    <input 
                                        required 
                                        type="text" 
                                        inputMode="decimal"
                                        maxLength={15}
                                        placeholder="0.00" 
                                        value={txForm.amount} 
                                        onChange={handleAmountChange} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: txAmountError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '1.1rem', fontWeight: '900' }} 
                                    />
                                    {txAmountError && (
                                        <span style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: '700', marginTop: '0.3rem', display: 'block' }}>
                                            {txAmountError}
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Asset narrative / Memo</label>
                                    <input placeholder="e.g., Advance for marketing services" type="text" value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                        Attach Bill / Payment Proof (Optional)
                                    </label>
                                    {txForm.bill_url ? (
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                                                <Paperclip size={16} color="#064E3B" />
                                                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1E293B', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                                                    {txForm.bill_name || 'Attached Proof'}
                                                </span>
                                            </div>
                                            <button 
                                                type="button" 
                                                onClick={() => setTxForm(prev => ({ ...prev, bill_url: '', bill_name: '' }))} 
                                                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#EF4444', padding: '2px', display: 'flex' }}
                                                title="Remove proof attachment"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    ) : (
                                        <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem', border: '2px dashed #CBD5E1', borderRadius: '12px', background: '#F8FAFC', cursor: 'pointer', transition: 'border-color 0.2s' }}>
                                            <input 
                                                type="file" 
                                                accept="image/*,application/pdf" 
                                                onChange={handleProofUpload} 
                                                style={{ display: 'none' }} 
                                            />
                                            <Paperclip size={20} color="#64748B" style={{ marginBottom: '4px' }} />
                                            <span style={{ fontSize: '0.8rem', fontWeight: '750', color: '#334155' }}>Click to upload bill / receipt proof</span>
                                            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Supported formats: JPG, PNG, WEBP, PDF (Max 10 MB)</span>
                                        </label>
                                    )}
                                </div>
                                <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer' }}>
                                    Authorize Entry Log
                                </button>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 3: Setup Alert / Repayment Alert */}
            <AnimatePresence>
                {isReminderModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Schedule Repayment Alert</h3>
                                <button onClick={() => setIsReminderModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleDispatchAlert} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Target Contact <span style={{ color: '#EF4444' }}>*</span></label>
                                    <select required value={reminderForm.person_id} onChange={(e) => setReminderForm({ ...reminderForm, person_id: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                        <option value="">Select contact...</option>
                                        {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Memo Label <span style={{ color: '#EF4444' }}>*</span></label>
                                        <input required placeholder="e.g. Loan Repayment Due" type="text" value={reminderForm.title} onChange={(e) => setReminderForm({ ...reminderForm, title: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Claim Cap (₹)</label>
                                        <input 
                                            type="text" 
                                            inputMode="decimal"
                                            placeholder="0.00" 
                                            value={reminderForm.amount} 
                                            onChange={(e) => {
                                                let val = e.target.value.replace(/[^0-9.]/g, '');
                                                const parts = val.split('.');
                                                if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
                                                const intPart = parts[0].slice(0, 12);
                                                const decPart = parts.length > 1 ? '.' + parts[1].slice(0, 2) : '';
                                                val = intPart + decPart;
                                                setReminderAmountError('');
                                                setReminderForm({ ...reminderForm, amount: val });
                                            }} 
                                            style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: reminderAmountError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontWeight: '900' }} 
                                        />
                                        {reminderAmountError && (
                                            <span style={{ fontSize: '0.75rem', color: '#EF4444', fontWeight: '700', marginTop: '0.3rem', display: 'block' }}>
                                                {reminderAmountError}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Maturity / Due Date <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input required type="date" min="1900-01-01" max="2100-12-31" value={reminderForm.due_date} onChange={(e) => setReminderForm({ ...reminderForm, due_date: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                </div>
                                <button 
                                    type="submit" 
                                    disabled={isSubmitting || isDispatching || createReminderMutation.isPending} 
                                    style={{ 
                                        width: '100%', 
                                        padding: '1rem', 
                                        borderRadius: '16px', 
                                        background: (isSubmitting || isDispatching || createReminderMutation.isPending) ? '#94A3B8' : 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', 
                                        color: 'white', 
                                        border: 'none', 
                                        fontWeight: '800', 
                                        fontSize: '1.1rem', 
                                        cursor: (isSubmitting || isDispatching || createReminderMutation.isPending) ? 'not-allowed' : 'pointer' 
                                    }}
                                >
                                    {isSubmitting || isDispatching || createReminderMutation.isPending ? 'Scheduling Alert...' : 'Dispatch Repayment Alert'}
                                </button>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
            {/* Modal 4: Person Detail Profile Modal */}
            <AnimatePresence>
                {selectedPersonId && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '750px', borderRadius: '32px', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                            {/* Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '2rem', background: '#F0F9F4', borderBottom: '1px solid #DCF2E4' }}>
                                {isPersonDetailLoading ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', height: '80px' }}>
                                        <div className="premium-loader" style={{ width: '24px', height: '24px', border: '3px solid #DCF2E4', borderTopColor: '#1B6B3A', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                                        <p style={{ margin: 0, fontWeight: '700', color: '#064E3B' }}>Accessing network dossier...</p>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                                        {renderAvatar(personDetails?.name, 80)}
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                                                <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '900', color: '#064E3B', textTransform: 'uppercase' }}>{personDetails?.name}</h2>
                                                <span style={{ padding: '0.25rem 0.75rem', borderRadius: '8px', background: '#EFF6FF', color: '#1E40AF', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>{personDetails?.role_type}</span>
                                                {activeConfig.partyGroup && personDetails?.relationship && (
                                                    <span style={{ padding: '0.25rem 0.75rem', borderRadius: '8px', background: '#FEF3C7', color: '#D97706', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Group: {personDetails.relationship}</span>
                                                )}
                                                {activeConfig.partyStatus && (
                                                    <span 
                                                        onClick={() => {
                                                            const meta = getContactMeta(personDetails.contact_info);
                                                            const newStatus = meta.status === 'active' ? 'inactive' : 'active';
                                                            const updatedMeta = serializeContactMeta(newStatus, 0);
                                                            updateContactMutation.mutate({
                                                                id: personDetails.id,
                                                                data: { ...personDetails, contact_info: updatedMeta }
                                                            });
                                                        }}
                                                        style={{ padding: '0.25rem 0.75rem', borderRadius: '8px', background: getContactMeta(personDetails.contact_info).status === 'active' ? '#DCF2E4' : '#FEE2E2', color: getContactMeta(personDetails.contact_info).status === 'active' ? '#16A34A' : '#EF4444', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', cursor: 'pointer' }}
                                                        title="Click to toggle status"
                                                    >
                                                        {getContactMeta(personDetails.contact_info).status}
                                                    </span>
                                                )}
                                            </div>
                                            <div style={{ margin: 0, color: '#64748B', fontWeight: '600', display: 'flex', gap: '1rem', fontSize: '0.85rem' }}>
                                                {personDetails?.company && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Building2 size={14} /> {personDetails.company}</span>}
                                                {personDetails?.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Phone size={14} /> {personDetails.phone}</span>}
                                                {personDetails?.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Mail size={14} /> {personDetails.email}</span>}
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                    <button 
                                        onClick={() => handleSendWhatsAppReminder(personDetails, computedNetBalance)}
                                        style={{ border: 'none', background: 'white', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                        title="Share Contact"
                                    >
                                        <Share2 size={18} />
                                    </button>
                                    <button onClick={() => setSelectedPersonId(null)} style={{ border: 'none', background: 'white', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <X size={20} />
                                    </button>
                                </div>
                            </div>

                            {/* Content Body */}
                            <div style={{ padding: '2rem', overflowY: 'auto', flex: 1, background: '#FAFAF9' }}>
                                {!isPersonDetailLoading && personDetails && (
                                    <>

                                        {/* Exposure Card */}
                                        <div style={{ background: computedNetBalance >= 0 ? '#ECFDF5' : '#FEF2F2', padding: '1.75rem', borderRadius: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', border: '1.5px solid', borderColor: computedNetBalance >= 0 ? '#A7F3D0' : '#FCA5A5', boxShadow: '0 4px 10px -2px rgba(0,0,0,0.02)' }}>
                                            <div>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '850', textTransform: 'uppercase', color: computedNetBalance >= 0 ? '#047857' : '#B91C1C', letterSpacing: '0.05em' }}>Consolidated Ledger Stand</p>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '2.25rem', fontWeight: '950', color: computedNetBalance >= 0 ? '#065F46' : '#991B1B', letterSpacing: '-0.03em' }}>
                                                    {formatCurr(computedNetBalance)}
                                                </h3>
                                                {activeConfig.payReminder && computedNetBalance !== 0 && (
                                                    <button 
                                                        onClick={() => handleSendWhatsAppReminder(personDetails, computedNetBalance)}
                                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', border: 'none', background: computedNetBalance >= 0 ? '#D1FAE5' : '#FEE2E2', color: computedNetBalance >= 0 ? '#065F46' : '#991B1B', padding: '0.4rem 0.8rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '800', marginTop: '0.75rem', cursor: 'pointer' }}
                                                    >
                                                        <MessageSquare size={13} /> Send Payment Reminder
                                                    </button>
                                                )}
                                            </div>
                                            <div style={{ width: '56px', height: '56px', borderRadius: '18px', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', color: computedNetBalance >= 0 ? '#059669' : '#DC2626', boxShadow: '0 4px 6px rgba(0,0,0,0.04)' }}>
                                                {computedNetBalance >= 0 ? <TrendingUp size={28} /> : <TrendingDown size={28} />}
                                            </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem' }}>
                                            {/* Recent Ledger List */}
                                           <div>
    <div
        style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.75rem'
        }}
    >
        <h4
            style={{
                fontSize: '0.95rem',
                fontWeight: '900',
                color: '#1E293B',
                margin: 0,
                textTransform: 'uppercase',
                letterSpacing: '0.02em'
            }}
        >
            Direct Ledger Activity
        </h4>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
                onClick={() => {
                    setShowLedgerSearch(prev => !prev);

                    if (showLedgerSearch) {
                        setLedgerSearchTerm('');
                    }
                }}
                style={{
                    background: 'none',
                    border: 'none',
                    color: showLedgerSearch ? '#1B6B3A' : '#94A3B8',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex'
                }}
                title="Search entries"
            >
                <Search size={16} />
            </button>

            <ArrowLeftRight size={16} style={{ color: '#94A3B8' }} />
        </div>
    </div>

    {showLedgerSearch && (
        <div style={{ marginBottom: '0.75rem' }}>
            <input
                type="text"
                placeholder="Search by amount, date, or memo..."
                value={ledgerSearchTerm}
                onChange={(e) => setLedgerSearchTerm(e.target.value)}
                autoFocus
                style={{
                    width: '100%',
                    padding: '0.6rem 1rem',
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    outline: 'none',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                    color: '#1E293B',
                    background: 'white',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
                    boxSizing: 'border-box'
                }}
            />
        </div>
    )}

    <div
        style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            maxHeight: '320px',
            overflowY: 'auto'
        }}
    >
        {isPersonTxLoading ? (
            <p style={{ color: '#94A3B8', fontSize: '0.85rem' }}>
                Loading transactions...
            </p>
        ) : (!personTx ||
          (personTx.data
              ? personTx.data.length === 0
              : personTx.length === 0)) ? (
            <div
                style={{
                    padding: '2rem',
                    border: '2px dashed #E2E8F0',
                    borderRadius: '16px',
                    textAlign: 'center',
                    background: 'white'
                }}
            >
                <p
                    style={{
                        margin: 0,
                        color: '#94A3B8',
                        fontSize: '0.85rem',
                        fontStyle: 'italic',
                        fontWeight: '600'
                    }}
                >
                    Zero financial assets logged.
                </p>
            </div>
        ) : (
            (() => {
                const allTx = [...(personTx.data || personTx || [])].sort((a, b) => {
                    const dateA = new Date(a.date || a.execution_date || a.updatedAt || a.updated_at || a.createdAt || a.created_at || 0).getTime();
                    const dateB = new Date(b.date || b.execution_date || b.updatedAt || b.updated_at || b.createdAt || b.created_at || 0).getTime();
                    if (dateB !== dateA) return dateB - dateA;
                    return (Number(b.id) || 0) - (Number(a.id) || 0);
                });

                const filtered = ledgerSearchTerm.trim()
                    ? allTx.filter(t => {
                          const term = ledgerSearchTerm.toLowerCase().trim();

                          const matchDesc = (t.description || '')
                              .toLowerCase()
                              .includes(term);

                          const matchAmt = String(t.amount).includes(term);

                          const matchDate = new Date(t.date)
                              .toLocaleDateString('en-IN')
                              .includes(term);

                          const matchType = (t.type || '')
                              .toLowerCase()
                              .includes(term);

                          return (
                              matchDesc ||
                              matchAmt ||
                              matchDate ||
                              matchType
                          );
                      })
                    : allTx;

                return filtered.length === 0 ? (
                    <div
                        style={{
                            padding: '1.5rem',
                            border: '2px dashed #E2E8F0',
                            borderRadius: '16px',
                            textAlign: 'center',
                            background: 'white'
                        }}
                    >
                        <p
                            style={{
                                margin: 0,
                                color: '#94A3B8',
                                fontSize: '0.85rem',
                                fontStyle: 'italic',
                                fontWeight: '600'
                            }}
                        >
                            No matching entries found for "
                            {ledgerSearchTerm}"
                        </p>
                    </div>
                ) : (
                    filtered.map((t) => (
                        <div
                            key={t.id}
                            style={{
                                padding: '1.1rem 1.25rem',
                                background: 'white',
                                border: '1px solid #E2E8F0',
                                borderRadius: '16px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.01)',
                                gap: '1rem'
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.25rem',
                                    flex: 1
                                }}
                            >
                                <p
                                    style={{
                                        margin: 0,
                                        fontSize: '0.9rem',
                                        fontWeight: '800',
                                        color: '#334155'
                                    }}
                                >
                                    {t.description || 'Registry entry'}
                                </p>

                                <p
                                    style={{
                                        margin: 0,
                                        fontSize: '0.75rem',
                                        color: '#94A3B8',
                                        fontWeight: '600'
                                    }}
                                >
                                    {new Date(t.date).toLocaleDateString(
                                        'en-IN'
                                    )}
                                </p>
                            </div>

                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.75rem'
                                }}
                            >
                                <div style={{ textAlign: 'right' }}>
                                    <span
                                        style={{
                                            fontSize: '1.05rem',
                                            fontWeight: '900',
                                            color:
                                                t.type === 'lent'
                                                    ? '#059669'
                                                    : '#DC2626'
                                        }}
                                    >
                                        {t.type === 'lent' ? '+' : '-'}
                                        {formatCurr(t.amount)}
                                    </span>

                                    <div
                                        style={{
                                            fontSize: '0.65rem',
                                            fontWeight: '850',
                                            textTransform: 'uppercase',
                                            color:
                                                t.type === 'lent'
                                                    ? '#10B981'
                                                    : '#EF4444',
                                            marginTop: '2px'
                                        }}
                                    >
                                        {t.type}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: 'flex',
                                        gap: '0.35rem',
                                        borderLeft: '1px solid #E2E8F0',
                                        paddingLeft: '0.75rem',
                                        alignItems: 'center'
                                    }}
                                >
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();

                                            setEditingTxId(t.id);

                                            setInlineTxForm({
                                                type: t.type,
                                                amount: t.amount,
                                                date: new Date(t.date)
                                                    .toISOString()
                                                    .split('T')[0],
                                                description:
                                                    t.description || ''
                                            });

                                            setIsInlineTxOpen(true);
                                            setIsInlineRemOpen(false);
                                        }}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#94A3B8',
                                            cursor: 'pointer',
                                            transition: 'color 0.2s',
                                            padding: '4px'
                                        }}
                                        onMouseOver={(e) =>
                                            (e.currentTarget.style.color =
                                                '#7C3AED')
                                        }
                                        onMouseOut={(e) =>
                                            (e.currentTarget.style.color =
                                                '#94A3B8')
                                        }
                                        title="Edit Transaction"
                                    >
                                        <Edit2 size={15} />
                                    </button>

                                    <button
                                        onClick={async (e) => {
                                            e.stopPropagation();

                                            if (
                                                await window.confirm(
                                                    'Are you sure you want to delete this transaction?'
                                                )
                                            ) {
                                                deleteTxMutation.mutate(t);
                                            }
                                        }}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#94A3B8',
                                            cursor: 'pointer',
                                            transition: 'color 0.2s',
                                            padding: '4px'
                                        }}
                                        onMouseOver={(e) =>
                                            (e.currentTarget.style.color =
                                                '#EF4444')
                                        }
                                        onMouseOut={(e) =>
                                            (e.currentTarget.style.color =
                                                '#94A3B8')
                                        }
                                        title="Delete Transaction"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
                );
            })()
        )}
    </div>
</div>

                                            {/* Specific Reminder Flows */}
                                            {/* Right Column: Reminders OR Inline Transaction Form OR Inline Reminder Form */}
                                            <AnimatePresence mode="wait">
                                                {isInlineTxOpen ? (
                                                    <Motion.div key="tx-form" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} style={{ background: '#F8FAFC', padding: '1.5rem', borderRadius: '24px', border: '1px solid #E2E8F0' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                                            <h4 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#064E3B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                                                {editingTxId ? 'Edit Registry Entry' : 'Log New Entry'}
                                                            </h4>
                                                            <button type="button" onClick={() => { setIsInlineTxOpen(false); setEditingTxId(null); setInlineTxForm({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '' }); }} style={{ border: 'none', background: 'white', padding: '4px', borderRadius: '8px', cursor: 'pointer', display: 'flex', color: '#64748B' }}><X size={16} /></button>
                                                        </div>
                                                        <form onSubmit={handleSaveInlineTx} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>DIRECTION</label>
                                                                <select value={inlineTxForm.type} onChange={(e) => setInlineTxForm({ ...inlineTxForm, type: e.target.value })} style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', outline: 'none', fontSize: '0.85rem' }}>
                                                                    <option value="lent">I Lent Money (+)</option>
                                                                    <option value="borrowed">I Borrowed Money (-)</option>
                                                                </select>
                                                            </div>
                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                                                <div>
                                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>AMOUNT ({currency.symbol})</label>
                                                                    <input 
                                                                        required 
                                                                        type="text" 
                                                                        inputMode="decimal"
                                                                        maxLength={15}
                                                                        placeholder="0.00" 
                                                                        value={inlineTxForm.amount} 
                                                                        onChange={handleInlineTxAmountChange} 
                                                                        style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: inlineTxAmountError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontWeight: '800', fontSize: '0.9rem' }} 
                                                                    />
                                                                    {inlineTxAmountError && (
                                                                        <span style={{ fontSize: '0.72rem', color: '#EF4444', fontWeight: '700', marginTop: '0.25rem', display: 'block' }}>
                                                                            {inlineTxAmountError}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>DATE</label>
                                                                    <input type="date" min="1900-01-01" max="2100-12-31" value={inlineTxForm.date} onChange={(e) => setInlineTxForm({ ...inlineTxForm, date: e.target.value })} style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} />
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>MEMO / NARRATIVE</label>
                                                                <input placeholder="Registry note..." type="text" value={inlineTxForm.description} onChange={(e) => setInlineTxForm({ ...inlineTxForm, description: e.target.value })} style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} />
                                                            </div>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>BILL / PAYMENT PROOF (OPTIONAL)</label>
                                                                {inlineTxForm.bill_url ? (
                                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                                        <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                                                                            {inlineTxForm.bill_name || 'Proof attached'}
                                                                        </span>
                                                                        <button type="button" onClick={() => setInlineTxForm(prev => ({ ...prev, bill_url: '', bill_name: '' }))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#EF4444' }}>
                                                                            <X size={14} />
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0.5rem 0.75rem', border: '1px dashed #CBD5E1', borderRadius: '10px', background: '#F8FAFC', cursor: 'pointer' }}>
                                                                        <input type="file" accept="image/*,application/pdf" onChange={handleInlineProofUpload} style={{ display: 'none' }} />
                                                                        <Paperclip size={14} color="#64748B" />
                                                                        <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Attach receipt proof</span>
                                                                    </label>
                                                                )}
                                                            </div>
                                                            <button type="submit" disabled={createTxMutation.isPending || updateTxMutation.isPending} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', marginTop: '0.5rem' }}>
                                                                {createTxMutation.isPending || updateTxMutation.isPending ? 'Saving...' : editingTxId ? 'Update Entry' : 'Submit Entry'}
                                                            </button>
                                                        </form>
                                                    </Motion.div>
                                                ) : isInlineRemOpen ? (
                                                    <Motion.div key="rem-form" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} style={{ background: '#FFFBEB', padding: '1.5rem', borderRadius: '24px', border: '1px solid #FEF3C7' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                                            <h4 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#B45309', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Set Maturity Alarm</h4>
                                                            <button type="button" onClick={() => setIsInlineRemOpen(false)} style={{ border: 'none', background: 'white', padding: '4px', borderRadius: '8px', cursor: 'pointer', display: 'flex', color: '#D97706' }}><X size={16} /></button>
                                                        </div>
                                                        <form onSubmit={handleSaveInlineRem} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#B45309', marginBottom: '0.25rem' }}>PURPOSE / DETAILS</label>
                                                                <input required placeholder="e.g. Handloan Repayment Date" type="text" value={inlineRemForm.title} onChange={(e) => setInlineRemForm({ ...inlineRemForm, title: e.target.value })} style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #FCD34D', outline: 'none', fontSize: '0.85rem' }} />
                                                            </div>
                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                                                <div>
                                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#B45309', marginBottom: '0.25rem' }}>EXPECTED ({currency.symbol})</label>
                                                                    <input 
                                                                        required 
                                                                        type="number" 
                                                                        min="0"
                                                                        placeholder="0.00" 
                                                                        value={inlineRemForm.amount} 
                                                                        onChange={(e) => {
                                                                            const val = e.target.value;
                                                                            const amt = parseFloat(val);
                                                                            if (!isNaN(amt) && amt < 0) {
                                                                                setInlineRemAmountError('Expected amount cannot be negative.');
                                                                            } else {
                                                                                setInlineRemAmountError('');
                                                                            }
                                                                            setInlineRemForm({ ...inlineRemForm, amount: val });
                                                                        }} 
                                                                        style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: inlineRemAmountError ? '1.5px solid #EF4444' : '1px solid #FCD34D', outline: 'none', fontWeight: '800', fontSize: '0.9rem' }} 
                                                                    />
                                                                    {inlineRemAmountError && (
                                                                        <span style={{ fontSize: '0.72rem', color: '#EF4444', fontWeight: '700', marginTop: '0.25rem', display: 'block' }}>
                                                                            {inlineRemAmountError}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#B45309', marginBottom: '0.25rem' }}>DUE MATURITY</label>
                                                                    <input required type="date" min="1900-01-01" max="2100-12-31" value={inlineRemForm.due_date} onChange={(e) => setInlineRemForm({ ...inlineRemForm, due_date: e.target.value })} style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #FCD34D', outline: 'none', fontSize: '0.85rem' }} />
                                                                </div>
                                                            </div>
                                                            <button type="submit" disabled={createReminderMutation.isPending || updateReminderMutation.isPending} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                                <Bell size={16} /> {createReminderMutation.isPending || updateReminderMutation.isPending ? 'Saving...' : editingRemId ? 'Update Alarm' : 'Enable Alarm'}
                                                            </button>
                                                        </form>
                                                    </Motion.div>
                                                ) : (
                                                    <Motion.div key="reminders" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                                            <h4 style={{ fontSize: '0.95rem', fontWeight: '900', color: '#1E293B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Maturity Due Alerts</h4>
                                                            <Bell size={16} style={{ color: '#94A3B8' }} />
                                                        </div>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                            {isPersonRemLoading ? (
                                                                <p style={{ color: '#94A3B8', fontSize: '0.85rem' }}>Fetching deadlines...</p>
                                                            ) : (!personReminders || (personReminders.data ? personReminders.data.length === 0 : personReminders.length === 0)) ? (
                                                                <div style={{ padding: '2rem', border: '2px dashed #E2E8F0', borderRadius: '16px', textAlign: 'center', background: 'white' }}>
                                                                    <p style={{ margin: 0, color: '#94A3B8', fontSize: '0.85rem', fontStyle: 'italic', fontWeight: '600' }}>All accounts cleared.</p>
                                                                </div>
                                                            ) : (
                                                                (personReminders.data || personReminders || []).slice(0, 4).map((rem) => (
                                                                    <div key={rem.id} style={{ padding: '1.1rem 1.25rem', background: 'white', border: '1px solid #E2E8F0', borderLeft: '4px solid #F59E0B', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '0.5rem', boxShadow: '0 2px 4px rgba(0,0,0,0.01)' }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                                            <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#334155' }}>{rem.title}</span>
                                                                            <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#1E293B' }}>{formatCurr(rem.amount)}</span>
                                                                        </div>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: '#E11D48', fontWeight: '800' }}>
                                                                                <Calendar size={12} />
                                                                                <span>Matures: {new Date(rem.due_date).toLocaleDateString('en-IN')}</span>
                                                                            </div>
                                                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                                                <button
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setEditingRemId(rem.id);
                                                                                        setInlineRemForm({
                                                                                            title: rem.title,
                                                                                            amount: rem.amount,
                                                                                            due_date: new Date(rem.due_date).toISOString().split('T')[0]
                                                                                        });
                                                                                        setIsInlineRemOpen(true);
                                                                                        setIsInlineTxOpen(false);
                                                                                    }}
                                                                                    style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: '4px', display: 'flex' }}
                                                                                    title="Edit Alert"
                                                                                >
                                                                                    <Edit2 size={14} />
                                                                                </button>
                                                                                <button
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        markReminderCompleted(rem);
                                                                                    }}
                                                                                    style={{ background: 'none', border: 'none', color: '#10B981', cursor: 'pointer', padding: '4px', display: 'flex' }}
                                                                                    title="Mark alert as completed"
                                                                                >
                                                                                    <CheckCircle2 size={14} />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                    </Motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </>
                                )}
                            </div>
                            {/* Footer */}
                            <div style={{ padding: '1.5rem 2rem', borderTop: '1px solid #E2E8F0', background: 'white', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                                {!isInlineRemOpen && (
                                    <button onClick={() => { setIsInlineTxOpen(prev => !prev); setIsInlineRemOpen(false); if (isInlineTxOpen) { setEditingTxId(null); setInlineTxForm({ type: 'lent', amount: '', date: new Date().toISOString().split('T')[0], description: '' }); } }} style={{ padding: '0.75rem 1.5rem', borderRadius: '12px', background: isInlineTxOpen ? '#FEE2E2' : '#F1F5F9', border: 'none', color: isInlineTxOpen ? '#991B1B' : '#475569', fontWeight: '750', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        {isInlineTxOpen ? 'Cancel Entry' : <><Plus size={15} /> Record Transaction</>}
                                    </button>
                                )}
                                {!isInlineTxOpen && (
                                    <button onClick={() => { setIsInlineRemOpen(prev => !prev); setIsInlineTxOpen(false); if (isInlineRemOpen) { setEditingRemId(null); setInlineRemForm({ title: '', amount: '', due_date: new Date().toISOString().split('T')[0] }); } }} style={{ padding: '0.75rem 1.5rem', borderRadius: '12px', background: isInlineRemOpen ? '#FEF2F2' : '#FEF3C7', border: 'none', color: isInlineRemOpen ? '#991B1B' : '#D97706', fontWeight: '750', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        {isInlineRemOpen ? 'Cancel Alarm' : <><Bell size={15} /> Set Maturity Due</>}
                                    </button>
                                )}
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 5: Ledger Statement & Payment Reminder Modal */}
            <AnimatePresence>
                {isShareModalOpen && shareModalData && (() => {
                    const person = shareModalData.person;
                    const balance = Math.max(0, Number(person?.netExposure || person?.net_balance || shareModalData.balance || 0));
                    const isReceivable = balance >= 0;
                    
                    // Sender info
                    const senderName = userProfile?.name || 'CliKs User';
                    const senderPhone = userProfile?.phone || '';
                    
                    // Format date elegantly (e.g. 25 May 26)
                    const formatDateToLabel = (dateStr) => {
                        try {
                            const d = new Date(dateStr);
                            if (isNaN(d.getTime())) return dateStr;
                            const day = d.getDate();
                            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                            const month = monthNames[d.getMonth()];
                            const yearStr = d.getFullYear().toString().slice(-2);
                            return `${day} ${month} ${yearStr}`;
                        } catch {
                            return dateStr;
                        }
                    };
                    
                    const displayDate = formatDateToLabel(shareDate);

                    const drawCardToCanvas = (canvas) => {
                        const ctx = canvas.getContext('2d');

                        // Background
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, 800, 600);

                        // Card Outline
                        ctx.strokeStyle = '#F1F5F9';
                        ctx.lineWidth = 6;
                        ctx.strokeRect(15, 15, 770, 570);
                        
                        ctx.strokeStyle = '#E2E8F0';
                        ctx.lineWidth = 1.5;
                        ctx.strokeRect(20, 20, 760, 560);

                        // Draw golden mandala ornament (vector rotation)
                        ctx.save();
                        ctx.translate(680, 120);
                        ctx.strokeStyle = 'rgba(196, 160, 89, 0.12)'; // Delicate soft golden tone
                        ctx.lineWidth = 1.5;
                        for (let i = 0; i < 16; i++) {
                            ctx.beginPath();
                            ctx.arc(35, 0, 75, 0, Math.PI * 2);
                            ctx.stroke();
                            ctx.rotate((Math.PI * 2) / 16);
                        }
                        ctx.restore();

                        // Header Text
                        ctx.fillStyle = '#475569';
                        ctx.font = '600 28px system-ui, -apple-system, sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText(isReceivable ? 'Payment reminder for' : 'Ledger stand statement for', 400, 150);

                        // Amount (receivable red, payable green)
                        ctx.fillStyle = isReceivable ? '#DC2626' : '#16A34A';
                        ctx.font = '900 76px system-ui, -apple-system, sans-serif';
                        ctx.fillText(`${currency.symbol} ${parseFloat(shareAmount || 0).toLocaleString()}`, 400, 250);

                        // Date
                        ctx.fillStyle = '#64748B';
                        ctx.font = '600 24px system-ui, -apple-system, sans-serif';
                        ctx.fillText(`on ${displayDate}`, 400, 320);

                        // Divider Line
                        ctx.strokeStyle = '#E2E8F0';
                        ctx.lineWidth = 2.5;
                        ctx.beginPath();
                        ctx.moveTo(180, 380);
                        ctx.lineTo(620, 380);
                        ctx.stroke();

                        // Sent By Name
                        ctx.fillStyle = '#1E293B';
                        ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
                        ctx.fillText(`Sent by ${senderName}`, 400, 440);

                        // Sent By Details
                        ctx.fillStyle = '#64748B';
                        ctx.font = '500 22px system-ui, -apple-system, sans-serif';
                        ctx.fillText(`${senderName}${senderPhone ? ` | ${senderPhone}` : ''}`, 400, 495);

                        // Brand Seal
                        ctx.fillStyle = '#059669';
                        ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
                        ctx.fillText('CLIKS BUSINESS STATEMENT LOG', 400, 555);
                    };

                    const handleDownloadCard = () => {
                        const canvas = document.createElement('canvas');
                        canvas.width = 800;
                        canvas.height = 600;
                        drawCardToCanvas(canvas);

                        const link = document.createElement('a');
                        link.download = `ledger_reminder_${person?.name?.replace(/\s+/g, '_') || 'statement'}.png`;
                        link.href = canvas.toDataURL('image/png');
                        link.click();
                    };

                    // Format full clipboard/WhatsApp message text block
                    const whatsappMsg = `${senderName} (${senderPhone}) has requested a payment of ${currency.symbol}${parseFloat(shareAmount || 0).toLocaleString()} on CliKs.\n\n*Statement details for ${person?.name}:*\n- *Net Ledger Standing:* ${currency.symbol}${parseFloat(shareAmount || 0).toLocaleString()} (${isReceivable ? 'Receivable' : 'Payable'})\n- *Statement Date:* ${displayDate}\n\nPlease check details and settle the standing ledger. Thank you,\n${senderName}.`;

                    const handleCopyCardAndText = async () => {
                        try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 800;
                            canvas.height = 600;
                            drawCardToCanvas(canvas);

                            canvas.toBlob(async (blob) => {
                                if (!blob) {
                                    alert('Failed to generate card image Blob.');
                                    return;
                                }
                                try {
                                    // Construct clipboard item containing both PNG screenshot and text
                                    const clipboardItem = new ClipboardItem({
                                        'image/png': blob,
                                        'text/plain': new Blob([whatsappMsg], { type: 'text/plain' })
                                    });
                                    await navigator.clipboard.write([clipboardItem]);
                                    alert('Screenshot card and text statement both copied to clipboard! Paste it directly (Cmd+V) in WhatsApp.');
                                } catch (err) {
                                    console.error('Unified clipboard copy failed, falling back to text:', err);
                                    // Fallback to text if mixed copy is blocked
                                    await navigator.clipboard.writeText(whatsappMsg);
                                    alert('Ledger statement text copied to clipboard! (Image copy was restricted by browser/context).');
                                }
                            }, 'image/png');
                        } catch (err) {
                            console.error('Failed to copy card & text:', err);
                            alert('Failed to copy. Please try again.');
                        }
                    };

                    const handleWhatsAppShare = () => {
                        const targetPhone = person?.phone ? person.phone.replace(/[^0-9]/g, '') : '';
                        const waUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(whatsappMsg)}`;
                        window.open(waUrl, '_blank');
                    };

                    return (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(10px)' }}>
                            <Motion.div 
                                initial={{ opacity: 0, y: 20, scale: 0.98 }} 
                                animate={{ opacity: 1, y: 0, scale: 1 }} 
                                exit={{ opacity: 0, y: 20, scale: 0.98 }} 
                                style={{ background: '#F8FAFC', width: '92%', maxWidth: '820px', borderRadius: '36px', overflow: 'hidden', boxShadow: '0 30px 60px -15px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}
                            >
                                {/* Header Banner */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem 2rem', background: '#FFFFFF', borderBottom: '1.5px solid #F1F5F9' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ background: '#ECFDF5', padding: '8px', borderRadius: '12px', color: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <Share2 size={20} />
                                        </div>
                                        <div>
                                            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#064E3B' }}>Share Ledger Reminder</h3>
                                            <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '600' }}>Customize and send a premium statement log to {person?.name}</span>
                                        </div>
                                    </div>
                                    <button onClick={() => setIsShareModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.65rem', borderRadius: '14px', cursor: 'pointer', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
                                </div>

                                {/* Body Container split in two columns */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.1fr) 1fr', overflowY: 'auto', flex: 1, background: '#F8FAFC' }} className="share-grid-responsive">
                                    
                                    {/* Left Side: Controls */}
                                    <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', borderRight: '1.5px solid #F1F5F9' }}>
                                        
                                        {/* Amount input */}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.45rem' }}>Outstanding Amount ({currency.symbol})</label>
                                            <div style={{ position: 'relative' }}>
                                                <input 
                                                    type="text"
                                                    readOnly
                                                    disabled
                                                    value={parseFloat(shareAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    style={{ width: '100%', padding: '0.85rem 1rem', paddingLeft: '2rem', borderRadius: '14px', border: '1.5px solid #E2E8F0', fontSize: '1.15rem', fontWeight: '900', outline: 'none', color: isReceivable ? '#DC2626' : '#16A34A', background: '#F1F5F9', cursor: 'not-allowed', boxSizing: 'border-box' }}
                                                />
                                                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', fontWeight: '900', fontSize: '1.25rem', color: '#94A3B8' }}>{currency.symbol}</span>
                                            </div>
                                        </div>

                                        {/* Date selector */}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.45rem' }}>Maturity / Statement Date</label>
                                            <input 
                                                type="date" 
                                                min="1900-01-01" 
                                                max="2100-12-31" 
                                                value={shareDate} 
                                                onChange={(e) => setShareDate(e.target.value)} 
                                                style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '14px', border: '1.5px solid #E2E8F0', fontSize: '0.9rem', fontWeight: '750', outline: 'none', background: 'white' }} 
                                            />
                                        </div>

                                        {/* Action buttons */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: 'auto' }}>
                                            <button 
                                                onClick={handleWhatsAppShare} 
                                                style={{ width: '100%', padding: '0.9rem', borderRadius: '16px', border: 'none', background: '#16A34A', color: 'white', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', transition: 'transform 0.2s', boxShadow: '0 4px 12px rgba(22, 163, 74, 0.2)' }}
                                            >
                                                <MessageSquare size={18} />
                                                <span>Share on WhatsApp</span>
                                            </button>
                                            
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                                <button 
                                                    onClick={handleDownloadCard} 
                                                    style={{ padding: '0.85rem', borderRadius: '14px', border: '1.5px solid #E2E8F0', background: 'white', color: '#334155', fontWeight: '800', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
                                                >
                                                    <ChevronRight size={16} style={{ transform: 'rotate(90deg)' }} />
                                                    <span>Get PNG Card</span>
                                                </button>
                                                
                                                <button 
                                                    onClick={handleCopyCardAndText} 
                                                    style={{ padding: '0.85rem', borderRadius: '14px', border: '1.5px solid #E2E8F0', background: 'white', color: '#334155', fontWeight: '800', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}
                                                >
                                                    <CheckCircle2 size={16} />
                                                    <span>Copy Card & Text</span>
                                                </button>
                                            </div>
                                        </div>

                                    </div>

                                    {/* Right Side: Live Visual Preview */}
                                    <div style={{ padding: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F1F5F9' }}>
                                        <div style={{ background: 'white', width: '100%', maxWidth: '340px', borderRadius: '24px', padding: '1.75rem', border: '1px solid #E2E8F0', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)', position: 'relative', overflow: 'hidden' }}>
                                            
                                            {/* Mandala Ornament SVG (Elegant Flower Motif) */}
                                            <svg style={{ position: 'absolute', top: '-10px', right: '-10px', width: '130px', height: '130px', opacity: 0.22, pointerEvents: 'none' }} viewBox="0 0 100 100">
                                                <circle cx="50" cy="50" r="46" fill="none" stroke="#C4A059" strokeWidth="0.5" strokeDasharray="1 1" />
                                                <circle cx="50" cy="50" r="38" fill="none" stroke="#C4A059" strokeWidth="0.5" />
                                                {[...Array(12)].map((_, i) => (
                                                    <g key={i} transform={`rotate(${i * 30} 50 50)`}>
                                                        <path d="M 50 12 C 58 35, 42 35, 50 12 Z" fill="none" stroke="#C4A059" strokeWidth="0.6" />
                                                        <circle cx="50" cy="24" r="2.5" fill="none" stroke="#C4A059" strokeWidth="0.5" />
                                                    </g>
                                                ))}
                                            </svg>

                                            <div style={{ textAlign: 'center', marginTop: '1rem', position: 'relative', zIndex: 1 }}>
                                                <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: '750', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                    {isReceivable ? 'Payment reminder for' : 'Ledger stand statement for'}
                                                </p>
                                                
                                                <h2 style={{ margin: '0.75rem 0', fontSize: '2.3rem', fontWeight: '950', color: isReceivable ? '#DC2626' : '#16A34A', letterSpacing: '-0.02em' }}>
                                                    {currency.symbol}{parseFloat(shareAmount || 0).toLocaleString()}
                                                </h2>
                                                
                                                <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: '700', color: '#64748B' }}>
                                                    on {displayDate}
                                                </p>
                                            </div>

                                            {/* Center Divider */}
                                            <div style={{ height: '1px', borderTop: '2px dashed #E2E8F0', margin: '2rem 1rem' }}></div>

                                            <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                                                <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>
                                                    Sent by {senderName}
                                                </span>
                                                <span style={{ display: 'block', fontSize: '0.7rem', fontWeight: '600', color: '#64748B', marginTop: '3px' }}>
                                                    {senderName}{senderPhone ? ` | ${senderPhone}` : ''}
                                                </span>
                                            </div>

                                            {/* Bottom Brand Seal */}
                                            <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
                                                <span style={{ fontSize: '0.52rem', fontWeight: '900', color: '#10B981', letterSpacing: '0.15em', textTransform: 'uppercase', background: '#ECFDF5', padding: '4px 10px', borderRadius: '999px', border: '1px solid #A7F3D0' }}>
                                                    CLIKS BUSINESS STATEMENT
                                                </span>
                                            </div>

                                        </div>
                                    </div>

                                </div>

                                {/* Custom Responsive CSS styles injected inline to ensure columns stack on mobile */}
                                <style>
                                    {`
                                        @media (max-width: 680px) {
                                            .share-grid-responsive {
                                                grid-template-columns: 1fr !important;
                                            }
                                        }
                                    `}
                                </style>

                            </Motion.div>
                        </div>
                    );
                })()}
            </AnimatePresence>

            {/* Modal 6: Repayment Alert Delete Confirmation Dialog */}
            <AnimatePresence>
                {alertToDelete && (
                    <div 
                        style={{ 
                            position: 'fixed', 
                            inset: 0, 
                            background: 'rgba(15, 23, 42, 0.45)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            zIndex: 1100, 
                            backdropFilter: 'blur(6px)',
                            padding: '1rem'
                        }}
                    >
                        <Motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 10 }} 
                            animate={{ opacity: 1, scale: 1, y: 0 }} 
                            exit={{ opacity: 0, scale: 0.95, y: 10 }} 
                            style={{ 
                                background: 'white', 
                                width: '100%', 
                                maxWidth: '440px', 
                                borderRadius: '24px', 
                                padding: '2rem', 
                                boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', 
                                position: 'relative',
                                border: '1px solid #FEE2E2'
                            }}
                        >
                            {/* Header icon + Warning Title */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '1.25rem' }}>
                                <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: '#FEE2E2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Trash2 size={22} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#111827', margin: 0 }}>
                                        Delete Repayment Alert
                                    </h3>
                                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280', fontWeight: '500' }}>
                                        Scheduled alert deletion confirmation
                                    </p>
                                </div>
                            </div>

                            {/* Warning details card with target contact and amount */}
                            <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '1rem 1.25rem', border: '1px solid #E2E8F0', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Target Contact</span>
                                    <span style={{ fontSize: '0.9rem', fontWeight: '900', color: '#0F172A' }}>
                                        {alertToDelete.target_contact || alertToDelete.person_name || 'Contact'}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: (alertToDelete.memo_label || alertToDelete.title) ? '0.5rem' : '0' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Claim Amount</span>
                                    <span style={{ fontSize: '1rem', fontWeight: '900', color: '#DC2626' }}>
                                        {formatCurr(alertToDelete.claim_cap !== undefined ? alertToDelete.claim_cap : alertToDelete.amount)}
                                    </span>
                                </div>
                                {(alertToDelete.memo_label || alertToDelete.title) && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Memo / Title</span>
                                        <span style={{ fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                                            {alertToDelete.memo_label || alertToDelete.title}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <p style={{ fontSize: '0.85rem', color: '#4B5563', lineHeight: 1.5, margin: '0 0 1.5rem 0' }}>
                                Are you sure you want to delete this scheduled repayment alert for <strong>{alertToDelete.target_contact || alertToDelete.person_name || 'this contact'}</strong>? This action cannot be reversed.
                            </p>

                            {/* Actions: Cancel & Confirm Delete */}
                            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                                <button
                                    type="button"
                                    onClick={() => setAlertToDelete(null)}
                                    style={{
                                        padding: '0.65rem 1.25rem',
                                        borderRadius: '12px',
                                        border: '1px solid #D1D5DB',
                                        background: 'white',
                                        color: '#374151',
                                        fontWeight: '700',
                                        fontSize: '0.875rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = alertToDelete;
                                        deleteReminderMutation.mutate(target, {
                                            onSettled: () => {
                                                setAlertToDelete(null);
                                            }
                                        });
                                    }}
                                    disabled={deleteReminderMutation.isPending}
                                    style={{
                                        padding: '0.65rem 1.25rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: '#DC2626',
                                        color: 'white',
                                        fontWeight: '800',
                                        fontSize: '0.875rem',
                                        cursor: deleteReminderMutation.isPending ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}
                                >
                                    {deleteReminderMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                                </button>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: Create Financial Group */}
            <AnimatePresence>
                {isCreateGroupModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '580px', borderRadius: '28px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '38px', height: '38px', borderRadius: '12px', background: '#ECFDF5', color: '#065F46', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <FolderKanban size={20} />
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '900', color: '#0F172A' }}>New Financial Group</h3>
                                        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B' }}>Create a shared syndicate or pool with verified @bnxmail.com partners</p>
                                    </div>
                                </div>
                                <button onClick={() => setIsCreateGroupModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}>
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                if (!newGroupForm.name.trim()) return alert('Please enter a group name');

                                let finalMembers = [...newGroupForm.members];
                                const pendingEmail = (tempMemberInput.email || '').trim().toLowerCase();
                                if (pendingEmail) {
                                    const localPart = pendingEmail.endsWith('@bnxmail.com') ? pendingEmail.slice(0, -'@bnxmail.com'.length) : '';
                                    if (!pendingEmail.endsWith('@bnxmail.com') || localPart.length < 3 || !/^[a-z0-9._-]+$/.test(localPart)) {
                                        setTempMemberEmailError('Only valid @bnxmail.com emails (min 3 characters before @) are permitted.');
                                        return;
                                    }
                                    if (!tempMemberInput.name.trim()) {
                                        setTempMemberEmailError('Please enter the partner name or click Add.');
                                        return;
                                    }
                                    if (!finalMembers.some(m => m.email.toLowerCase() === pendingEmail)) {
                                        finalMembers.push({
                                            name: tempMemberInput.name.trim(),
                                            email: pendingEmail,
                                            role: tempMemberInput.role || 'member'
                                        });
                                    }
                                }

                                createGroupMutation.mutate({
                                    ...newGroupForm,
                                    members: finalMembers,
                                    target_amount: Number(newGroupForm.target_amount) || 0
                                });
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Group Title <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        placeholder="e.g. Q4 Inventory Syndicate or Retail Expansion Pool" 
                                        type="text" 
                                        value={newGroupForm.name} 
                                        onChange={(e) => setNewGroupForm({ ...newGroupForm, name: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.9rem' }} 
                                    />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Group Financial Model</label>
                                        <select 
                                            value={newGroupForm.group_type} 
                                            onChange={(e) => setNewGroupForm({ ...newGroupForm, group_type: e.target.value })} 
                                            style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.85rem', fontWeight: '700' }}
                                        >
                                            <option value="syndicate">Business Syndicate</option>
                                            <option value="pool">Savings & Contribution Pool</option>
                                            <option value="project">Project Expenses</option>
                                            <option value="credit">Lending & Credit Circle</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Target Pool Amount (Optional)</label>
                                        <input 
                                            placeholder="e.g. 500000" 
                                            type="number" 
                                            value={newGroupForm.target_amount} 
                                            onChange={(e) => setNewGroupForm({ ...newGroupForm, target_amount: e.target.value })} 
                                            style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.9rem' }} 
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Description & Purpose</label>
                                    <textarea 
                                        placeholder="Outline capital objectives, expense boundaries, or settlement frequency..." 
                                        rows={2}
                                        value={newGroupForm.description} 
                                        onChange={(e) => setNewGroupForm({ ...newGroupForm, description: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                </div>

                                {/* Member Invitations Sub-Section */}
                                <div style={{ padding: '1rem', background: '#F8FAFC', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                        <label style={{ fontSize: '0.78rem', fontWeight: '850', color: '#1E293B' }}>
                                            Invite Group Partners (Strictly @bnxmail.com)
                                        </label>
                                        <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                            {newGroupForm.members.length} invited
                                        </span>
                                    </div>

                                    {/* Contact Quick Picker from Enrolled People */}
                                    <div style={{ marginBottom: '0.65rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.3rem' }}>
                                            Select Enrolled Contact to Invite ({people.filter(p => p.email).length} Contacts Available)
                                        </label>
                                        <select 
                                            value=""
                                            onChange={(e) => {
                                                const selectedPerson = people.find(p => String(p.id) === String(e.target.value));
                                                if (selectedPerson) {
                                                    setTempMemberInput({
                                                        name: selectedPerson.name || '',
                                                        email: selectedPerson.email || '',
                                                        role: tempMemberInput.role || 'member'
                                                    });
                                                    setTempMemberEmailError('');
                                                }
                                            }}
                                            style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1.5px solid #CBD5E1', background: 'white', fontSize: '0.8rem', fontWeight: '600' }}
                                        >
                                            <option value="">-- Choose from your contacts list to auto-fill --</option>
                                            {people.filter(p => p.email).map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name} ({p.email}) — {p.role_type || p.relationship || 'Contact'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Partner Input Row */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 1fr auto', gap: '0.5rem', alignItems: 'center' }}>
                                        <input 
                                            placeholder="Name" 
                                            value={tempMemberInput.name} 
                                            onChange={(e) => setTempMemberInput({ ...tempMemberInput, name: e.target.value })}
                                            style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', outline: 'none' }} 
                                        />
                                        <input 
                                            placeholder="partner@bnxmail.com" 
                                            value={tempMemberInput.email} 
                                            onChange={(e) => {
                                                setTempMemberInput({ ...tempMemberInput, email: e.target.value });
                                                setTempMemberEmailError('');
                                            }}
                                            style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', border: tempMemberEmailError ? '1.5px solid #EF4444' : '1px solid #CBD5E1', fontSize: '0.8rem', outline: 'none' }} 
                                        />
                                        <select 
                                            value={tempMemberInput.role} 
                                            onChange={(e) => setTempMemberInput({ ...tempMemberInput, role: e.target.value })}
                                            style={{ padding: '0.6rem 0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.75rem', fontWeight: '700' }}
                                        >
                                            <option value="member">Member</option>
                                            <option value="manager">Manager</option>
                                            <option value="auditor">Auditor</option>
                                        </select>
                                        <button 
                                            type="button"
                                            onClick={() => {
                                                const email = (tempMemberInput.email || '').trim().toLowerCase();
                                                const bnxRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
                                                if (!email) {
                                                    setTempMemberEmailError('Email required');
                                                    return;
                                                }
                                                if (!bnxRegex.test(email)) {
                                                    setTempMemberEmailError('Only @bnxmail.com allowed');
                                                    return;
                                                }
                                                const isEnrolled = people.some(p => p.email && p.email.trim().toLowerCase() === email);
                                                if (!isEnrolled) {
                                                    setTempMemberEmailError('Please select a contact from your enrolled contacts list.');
                                                    return;
                                                }
                                                if (newGroupForm.members.some(m => m.email === email)) {
                                                    setTempMemberEmailError('Already added');
                                                    return;
                                                }
                                                setNewGroupForm({
                                                    ...newGroupForm,
                                                    members: [...newGroupForm.members, {
                                                        name: (tempMemberInput.name || email.split('@')[0]).trim(),
                                                        email,
                                                        role: tempMemberInput.role
                                                    }]
                                                });
                                                setTempMemberInput({ name: '', email: '', role: 'member' });
                                                setTempMemberEmailError('');
                                            }}
                                            style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: '#064E3B', color: 'white', border: 'none', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                                        >
                                            Add
                                        </button>
                                    </div>
                                    {tempMemberEmailError && (
                                        <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.72rem', color: '#EF4444', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <AlertCircle size={12} /> {tempMemberEmailError}
                                        </p>
                                    )}

                                    {/* Invited Members Badges List */}
                                    {newGroupForm.members.length > 0 && (
                                        <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                            {newGroupForm.members.map((m, idx) => (
                                                <div key={idx} style={{ background: '#FFFFFF', padding: '0.35rem 0.65rem', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem' }}>
                                                    <span style={{ fontWeight: '800', color: '#1E293B' }}>{m.name}</span>
                                                    <span style={{ color: '#64748B' }}>({m.email})</span>
                                                    <span style={{ padding: '0.1rem 0.35rem', borderRadius: '4px', background: '#ECFDF5', color: '#065F46', fontSize: '0.65rem', fontWeight: '800' }}>{m.role}</span>
                                                    <X 
                                                        size={12} 
                                                        style={{ cursor: 'pointer', color: '#EF4444' }} 
                                                        onClick={() => {
                                                            setNewGroupForm({
                                                                ...newGroupForm,
                                                                members: newGroupForm.members.filter((_, i) => i !== idx)
                                                            });
                                                        }} 
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => setIsCreateGroupModalOpen(false)} 
                                        style={{ flex: 1, padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit" 
                                        disabled={createGroupMutation.isPending}
                                        style={{ flex: 2, padding: '0.75rem', borderRadius: '12px', border: 'none', background: '#064E3B', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                    >
                                        {createGroupMutation.isPending ? 'Dispatching Invites...' : 'Create Group & Send Invites'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: Full Group Details & Financial Ledger */}
            <AnimatePresence>
                {selectedGroupId && selectedGroupDetails && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)', padding: '1.25rem' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} style={{ background: '#FFFFFF', width: '100%', maxWidth: '960px', height: '88vh', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            {/* Header */}
                            <div style={{ padding: '1.5rem 2rem', background: '#064E3B', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <FolderKanban size={24} />
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: '900', color: 'white' }}>{selectedGroupDetails.name}</h3>
                                            <span style={{ padding: '0.2rem 0.6rem', borderRadius: '6px', background: 'rgba(255,255,255,0.2)', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>
                                                {selectedGroupDetails.group_type}
                                            </span>
                                        </div>
                                        {selectedGroupDetails.description && (
                                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#A7F3D0' }}>{selectedGroupDetails.description}</p>
                                        )}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <button 
                                        onClick={() => setIsAddGroupTxModalOpen(true)}
                                        style={{ padding: '0.6rem 1rem', borderRadius: '10px', background: '#10B981', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                    >
                                        <Plus size={14} /> Record Entry
                                    </button>
                                    <button 
                                        onClick={() => setIsInviteMemberModalOpen(true)}
                                        style={{ padding: '0.6rem 1rem', borderRadius: '10px', background: 'rgba(255,255,255,0.15)', color: 'white', border: '1px solid rgba(255,255,255,0.25)', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                    >
                                        <UserPlus size={14} /> Invite Member
                                    </button>
                                    <button onClick={() => setSelectedGroupId(null)} style={{ border: 'none', background: 'rgba(255,255,255,0.15)', color: 'white', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer' }}>
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Subtab Navigator */}
                            <div style={{ display: 'flex', borderBottom: '1px solid #E2E8F0', padding: '0 2rem', background: '#F8FAFC' }}>
                                {[
                                    { id: 'balances', label: 'Net Balances & Overview', icon: PieChart },
                                    { id: 'transactions', label: `Transactions (${selectedGroupDetails.transactions?.length || 0})`, icon: ArrowLeftRight },
                                    { id: 'members', label: `Members (${selectedGroupDetails.members?.length || 0})`, icon: Users }
                                ].map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setGroupActiveSubTab(tab.id)}
                                        style={{
                                            padding: '1rem 1.5rem',
                                            border: 'none',
                                            background: 'none',
                                            borderBottom: groupActiveSubTab === tab.id ? '3px solid #064E3B' : '3px solid transparent',
                                            color: groupActiveSubTab === tab.id ? '#064E3B' : '#64748B',
                                            fontWeight: groupActiveSubTab === tab.id ? '850' : '650',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <tab.icon size={16} /> {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Modal Content Body */}
                            <div style={{ flex: 1, overflowY: 'auto', padding: '2rem' }}>
                                {/* SUBTAB 1: Net Balances & Summary */}
                                {groupActiveSubTab === 'balances' && (
                                    <div>
                                        {/* Financial Highlights */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                                            <div style={{ padding: '1.25rem', background: '#F0FDF4', borderRadius: '18px', border: '1px solid #BBF7D0' }}>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>Total Contributed</p>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#065F46' }}>
                                                    {formatCurr(selectedGroupDetails.summary?.total_contributed || 0)}
                                                </h3>
                                            </div>
                                            <div style={{ padding: '1.25rem', background: '#FEF2F2', borderRadius: '18px', border: '1px solid #FECACA' }}>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '800', color: '#991B1B', textTransform: 'uppercase' }}>Total Expenses</p>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#991B1B' }}>
                                                    {formatCurr(selectedGroupDetails.summary?.total_expenses || 0)}
                                                </h3>
                                            </div>
                                            <div style={{ padding: '1.25rem', background: '#EFF6FF', borderRadius: '18px', border: '1px solid #BFDBFE' }}>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '800', color: '#1E40AF', textTransform: 'uppercase' }}>Net Fund In Hand</p>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#1D4ED8' }}>
                                                    {formatCurr(Math.max(0, (selectedGroupDetails.summary?.total_contributed || 0) - (selectedGroupDetails.summary?.total_expenses || 0)))}
                                                </h3>
                                            </div>
                                            <div style={{ padding: '1.25rem', background: '#F8FAFC', borderRadius: '18px', border: '1px solid #E2E8F0' }}>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Target Pool</p>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#1E293B' }}>
                                                    {selectedGroupDetails.target_amount > 0 ? formatCurr(selectedGroupDetails.target_amount) : 'Open Pool'}
                                                </h3>
                                            </div>
                                            <div style={{ padding: '1.25rem', background: '#F0FDF4', borderRadius: '18px', border: '1.5px solid #86EFAC' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                    <p style={{ margin: 0, fontSize: '0.72rem', fontWeight: '850', color: '#166534', textTransform: 'uppercase' }}>To Give (Private)</p>
                                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', background: '#DCFCE7', color: '#15803D', padding: '2px 6px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                        <Lock size={10} /> Outgoing
                                                    </span>
                                                </div>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#14532D' }}>
                                                    {formatCurr(selectedGroupDetails.summary?.total_private_commitments || 0)}
                                                </h3>
                                            </div>
                                            <div style={{ padding: '1.25rem', background: '#ECFDF5', borderRadius: '18px', border: '1.5px solid #6EE7B7' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                    <p style={{ margin: 0, fontSize: '0.72rem', fontWeight: '850', color: '#065F46', textTransform: 'uppercase' }}>To Receive (Private)</p>
                                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', background: '#D1FAE5', color: '#047857', padding: '2px 6px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                        <Lock size={10} /> Incoming
                                                    </span>
                                                </div>
                                                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.4rem', fontWeight: '900', color: '#065F46' }}>
                                                    {formatCurr(selectedGroupDetails.summary?.total_private_receivables || 0)}
                                                </h3>
                                            </div>
                                        </div>

                                        {/* Member Ledger Matrix */}
                                        <h4 style={{ fontSize: '1rem', fontWeight: '850', color: '#0F172A', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <ShieldCheck size={18} style={{ color: '#064E3B' }} /> Member Financial Positions & Net Dues
                                        </h4>
                                        <div style={{ background: 'white', borderRadius: '18px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                <thead>
                                                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Member</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Role / Status</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textAlign: 'right' }}>Total Paid</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textAlign: 'right' }}>Contributed</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textAlign: 'right' }}>Owed</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textAlign: 'right' }}>Net Balance</th>
                                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#047857', textAlign: 'right' }}>
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                <Lock size={11} /> Private Notes (Give / Receive)
                                                            </span>
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(selectedGroupDetails.balances || []).map(b => (
                                                        <tr key={b.member_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '1rem 1.25rem' }}>
                                                                <p style={{ margin: 0, fontWeight: '800', fontSize: '0.85rem', color: '#0F172A' }}>{b.name}</p>
                                                                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B' }}>{b.email}</p>
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem' }}>
                                                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                                                    <span style={{ padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#F1F5F9', color: '#334155', fontSize: '0.68rem', fontWeight: '800' }}>{b.role}</span>
                                                                    <span style={{ padding: '0.15rem 0.45rem', borderRadius: '4px', background: b.status === 'accepted' ? '#ECFDF5' : '#FEF3C7', color: b.status === 'accepted' ? '#065F46' : '#92400E', fontSize: '0.68rem', fontWeight: '800' }}>
                                                                        {b.status === 'accepted' ? 'Active' : 'Pending Invite'}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '750', color: '#1E293B', fontSize: '0.85rem' }}>
                                                                {formatCurr(b.total_paid)}
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '750', color: '#065F46', fontSize: '0.85rem' }}>
                                                                {formatCurr(b.total_contributed)}
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '750', color: '#991B1B', fontSize: '0.85rem' }}>
                                                                {formatCurr(b.total_owed)}
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                                                                <span style={{
                                                                    fontWeight: '900',
                                                                    fontSize: '0.9rem',
                                                                    color: b.net_balance > 0 ? '#10B981' : b.net_balance < 0 ? '#EF4444' : '#64748B'
                                                                }}>
                                                                    {b.net_balance > 0 ? `+${formatCurr(b.net_balance)}` : b.net_balance < 0 ? `-${formatCurr(Math.abs(b.net_balance))}` : formatCurr(0)}
                                                                </span>
                                                            </td>
                                                            <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                                                                {(() => {
                                                                    const myMemberId = selectedGroupDetails?.my_membership?.id;
                                                                    const myEmail = (userProfile?.email || '').toLowerCase().trim();
                                                                    const isMe = (myMemberId && (String(b.member_id) === String(myMemberId) || String(b.id) === String(myMemberId))) ||
                                                                                 (myEmail && (b.email || '').toLowerCase().trim() === myEmail);

                                                                    if (isMe) {
                                                                        if (selectedGroupDetails.summary?.total_private_receivables > 0) {
                                                                            return (
                                                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                                                                    <span style={{ fontWeight: '900', fontSize: '0.85rem', color: '#047857' }}>
                                                                                        Receiving: {formatCurr(selectedGroupDetails.summary.total_private_receivables)}
                                                                                    </span>
                                                                                    <span style={{ fontSize: '0.7rem', color: '#64748B' }}>From group partners</span>
                                                                                </div>
                                                                            );
                                                                        }
                                                                        return <span style={{ color: '#94A3B8', fontSize: '0.75rem', fontWeight: '750' }}>(You)</span>;
                                                                    }

                                                                    if (b.incoming_private_note) {
                                                                        return (
                                                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                                                                <span style={{ fontWeight: '900', fontSize: '0.85rem', color: '#047857' }}>
                                                                                    Will give you: {formatCurr(b.incoming_private_note.amount)}
                                                                                </span>
                                                                                {b.incoming_private_note.notes && (
                                                                                    <span style={{ fontSize: '0.7rem', color: '#047857', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontStyle: 'italic' }} title={b.incoming_private_note.notes}>
                                                                                        "{b.incoming_private_note.notes}"
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    }

                                                                    if (b.private_note) {
                                                                        return (
                                                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                                                                <span style={{ fontWeight: '900', fontSize: '0.85rem', color: '#047857' }}>
                                                                                    You will give: {formatCurr(b.private_note.amount)}
                                                                                </span>
                                                                                {b.private_note.notes && (
                                                                                    <span style={{ fontSize: '0.7rem', color: '#64748B', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={b.private_note.notes}>
                                                                                        {b.private_note.notes}
                                                                                    </span>
                                                                                )}
                                                                                <button
                                                                                    onClick={() => {
                                                                                        setPrivateNoteModalData({ member_id: b.member_id, name: b.name, email: b.email });
                                                                                        setPrivateNoteForm({ amount: b.private_note.amount || '', notes: b.private_note.notes || '' });
                                                                                    }}
                                                                                    style={{ border: 'none', background: 'none', color: '#059669', fontSize: '0.7rem', fontWeight: '750', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                                                                                >
                                                                                    Edit Note
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    }

                                                                    return (
                                                                        <button
                                                                            onClick={() => {
                                                                                setPrivateNoteModalData({ member_id: b.member_id, name: b.name, email: b.email });
                                                                                setPrivateNoteForm({ amount: '', notes: '' });
                                                                            }}
                                                                            style={{
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                                gap: '3px',
                                                                                padding: '0.35rem 0.65rem',
                                                                                borderRadius: '8px',
                                                                                border: '1px dashed #86EFAC',
                                                                                background: '#F0FDF4',
                                                                                color: '#15803D',
                                                                                fontSize: '0.72rem',
                                                                                fontWeight: '750',
                                                                                cursor: 'pointer'
                                                                            }}
                                                                        >
                                                                            <Plus size={11} /> Note to Give
                                                                        </button>
                                                                    );
                                                                })()}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* SUBTAB 2: Group Transactions */}
                                {groupActiveSubTab === 'transactions' && (
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>Shared Financial Entries</h4>
                                            <button 
                                                onClick={() => setIsAddGroupTxModalOpen(true)}
                                                style={{ padding: '0.55rem 0.95rem', borderRadius: '10px', background: '#064E3B', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                            >
                                                <Plus size={14} /> Record Entry
                                            </button>
                                        </div>

                                        {selectedGroupDetails.transactions?.length === 0 ? (
                                            <div style={{ padding: '3rem 1rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '18px', border: '1px dashed #CBD5E1' }}>
                                                <p style={{ margin: 0, color: '#64748B', fontSize: '0.85rem' }}>No financial transactions logged yet. Click "Record Entry" to log contributions, expenditures, or settlements.</p>
                                            </div>
                                        ) : (
                                            <div style={{ background: 'white', borderRadius: '18px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                    <thead>
                                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Date</th>
                                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Type</th>
                                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Title & Category</th>
                                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Recorded By / Payer</th>
                                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textAlign: 'right' }}>Amount</th>
                                                            <th style={{ padding: '1rem 1.25rem', width: '50px' }}></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedGroupDetails.transactions?.map(tx => (
                                                            <tr key={tx.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                <td style={{ padding: '1rem 1.25rem', fontSize: '0.8rem', color: '#64748B', fontWeight: '700' }}>
                                                                    {String(tx.date || tx.created_at).slice(0, 10)}
                                                                </td>
                                                                <td style={{ padding: '1rem 1.25rem' }}>
                                                                    <span style={{
                                                                        padding: '0.2rem 0.55rem',
                                                                        borderRadius: '6px',
                                                                        background: tx.type === 'contribution' ? '#ECFDF5' : tx.type === 'expense' ? '#FEF2F2' : '#EFF6FF',
                                                                        color: tx.type === 'contribution' ? '#065F46' : tx.type === 'expense' ? '#991B1B' : '#1E40AF',
                                                                        fontSize: '0.7rem',
                                                                        fontWeight: '800',
                                                                        textTransform: 'uppercase'
                                                                    }}>
                                                                        {tx.type}
                                                                    </span>
                                                                </td>
                                                                <td style={{ padding: '1rem 1.25rem' }}>
                                                                    <p style={{ margin: 0, fontWeight: '800', fontSize: '0.85rem', color: '#0F172A' }}>{tx.title}</p>
                                                                    <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748B' }}>{tx.category || 'General'}</p>
                                                                </td>
                                                                <td style={{ padding: '1rem 1.25rem', fontSize: '0.85rem', color: '#334155' }}>
                                                                    {tx.paid_by_name || 'Group'}
                                                                </td>
                                                                <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '900', fontSize: '0.9rem', color: tx.type === 'contribution' ? '#065F46' : '#991B1B' }}>
                                                                    {formatCurr(tx.amount)}
                                                                </td>
                                                                <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                                                                    <button
                                                                        onClick={async () => {
                                                                            if (await window.confirm('Delete this entry?')) {
                                                                                await peopleService.deleteGroupTransaction(selectedGroupId, tx.id);
                                                                                refetchGroupDetails();
                                                                            }
                                                                        }}
                                                                        style={{ border: 'none', background: 'none', color: '#94A3B8', cursor: 'pointer' }}
                                                                    >
                                                                        <Trash2 size={15} />
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* SUBTAB 3: Members & Invitations */}
                                {groupActiveSubTab === 'members' && (
                                    <div>
                                        <div style={{ marginBottom: '1rem' }}>
                                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>Group Governance & Participants</h4>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                                            {selectedGroupDetails.members?.map(m => {
                                                const isMe = m.user_id === user?.id || (user?.email && m.email?.toLowerCase() === user?.email?.toLowerCase()) || (selectedGroupDetails.my_membership?.id && m.id === selectedGroupDetails.my_membership.id);
                                                return (
                                                <div key={m.id} style={{ padding: '1.25rem', background: '#F8FAFC', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                                                    <div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <h5 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '850', color: '#0F172A' }}>{m.name}</h5>
                                                                {isMe && (
                                                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', background: '#F1F5F9', color: '#64748B', padding: '1px 5px', borderRadius: '4px' }}>(You)</span>
                                                                )}
                                                            </div>
                                                            <span style={{ padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#E2E8F0', color: '#334155', fontSize: '0.68rem', fontWeight: '800', textTransform: 'uppercase' }}>
                                                                {m.role}
                                                            </span>
                                                        </div>
                                                        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                            <Mail size={12} /> {m.email}
                                                        </p>
                                                    </div>

                                                    {/* Private Commitment Notes */}
                                                    <div style={{ padding: '0.65rem 0.85rem', background: '#F0FDF4', borderRadius: '12px', border: '1px solid #BBF7D0' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ fontSize: '0.7rem', fontWeight: '850', color: '#065F46', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                <Lock size={11} /> {isMe ? 'Private Balance' : 'Private Notes'}
                                                            </span>
                                                            {!isMe && (
                                                                <button
                                                                    onClick={() => {
                                                                        setPrivateNoteModalData({ member_id: m.id, name: m.name, email: m.email });
                                                                        setPrivateNoteForm({ amount: m.private_note?.amount || '', notes: m.private_note?.notes || '' });
                                                                    }}
                                                                    style={{ border: 'none', background: 'none', color: '#059669', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                                                >
                                                                    {m.private_note ? 'Edit' : '+ Note to Give'}
                                                                </button>
                                                            )}
                                                        </div>
                                                        {isMe ? (
                                                            <div style={{ marginTop: '4px' }}>
                                                                {m.incoming_private_note ? (
                                                                    <div>
                                                                        <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '900', color: '#065F46' }}>
                                                                            Receiving: {formatCurr(m.incoming_private_note.amount)}
                                                                        </p>
                                                                        {m.incoming_private_note.notes && (
                                                                            <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: '#047857', fontStyle: 'italic' }}>
                                                                                "{m.incoming_private_note.notes}"
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: '#64748B' }}>
                                                                        Your personal ledger card
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                {m.private_note && (
                                                                    <div>
                                                                        <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '900', color: '#064E3B' }}>
                                                                            You will give: {formatCurr(m.private_note.amount)}
                                                                        </p>
                                                                        {m.private_note.notes && (
                                                                            <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: '#047857', fontStyle: 'italic' }}>
                                                                                "{m.private_note.notes}"
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                )}
                                                                {m.incoming_private_note && (
                                                                    <div style={{ paddingTop: m.private_note ? '4px' : '0', borderTop: m.private_note ? '1px dashed #A7F3D0' : 'none' }}>
                                                                        <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: '900', color: '#047857' }}>
                                                                            Will give you: {formatCurr(m.incoming_private_note.amount)}
                                                                        </p>
                                                                        {m.incoming_private_note.notes && (
                                                                            <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: '#047857', fontStyle: 'italic' }}>
                                                                                "{m.incoming_private_note.notes}"
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                )}
                                                                {!m.private_note && !m.incoming_private_note && (
                                                                    <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: '#059669' }}>
                                                                        No private commitments set
                                                                    </p>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0' }}>
                                                        <span style={{
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            color: m.status === 'accepted' ? '#065F46' : m.status === 'pending' ? '#92400E' : '#991B1B'
                                                        }}>
                                                            {m.status === 'accepted' && <Check size={12} />}
                                                            {m.status === 'pending' && <Clock size={12} />}
                                                            {m.status === 'rejected' && <X size={12} />}
                                                            {m.status === 'accepted' ? 'Active Member' : m.status === 'pending' ? 'Pending Invite' : 'Declined'}
                                                        </span>
                                                        {selectedGroupDetails.my_membership?.role === 'admin' && m.role !== 'admin' && (
                                                            <button
                                                                onClick={async () => {
                                                                    if (await window.confirm(`Remove ${m.name} from this group?`)) {
                                                                        await peopleService.removeGroupMember(selectedGroupId, m.id);
                                                                        refetchGroupDetails();
                                                                    }
                                                                }}
                                                                style={{ border: 'none', background: 'none', color: '#EF4444', fontSize: '0.75rem', fontWeight: '750', cursor: 'pointer' }}
                                                            >
                                                                Remove
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: Add Group Transaction Entry */}
            <AnimatePresence>
                {isAddGroupTxModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#0F172A' }}>Record Group Transaction</h3>
                                <button onClick={() => setIsAddGroupTxModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}>
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                if (!groupTxForm.title.trim() || !groupTxForm.amount) return alert('Please enter title and amount');
                                addGroupTxMutation.mutate(groupTxForm);
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Entry Type</label>
                                        <select 
                                            value={groupTxForm.type} 
                                            onChange={(e) => setGroupTxForm({ ...groupTxForm, type: e.target.value })} 
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.85rem', fontWeight: '700' }}
                                        >
                                            <option value="expense">Group Expense</option>
                                            <option value="contribution">Member Deposit</option>
                                            <option value="loan">Member Loan</option>
                                            <option value="settlement">Settlement</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Amount <span style={{ color: '#EF4444' }}>*</span></label>
                                        <input 
                                            required 
                                            type="number" 
                                            placeholder="0.00" 
                                            value={groupTxForm.amount} 
                                            onChange={(e) => setGroupTxForm({ ...groupTxForm, amount: e.target.value })} 
                                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.9rem' }} 
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Title / Description <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        placeholder="e.g. Supplier Batch Payment or Initial Capital" 
                                        value={groupTxForm.title} 
                                        onChange={(e) => setGroupTxForm({ ...groupTxForm, title: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Date</label>
                                    <input 
                                        type="date" 
                                        min="1900-01-01" 
                                        max="2100-12-31" 
                                        value={groupTxForm.date} 
                                        onChange={(e) => setGroupTxForm({ ...groupTxForm, date: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                </div>

                                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => setIsAddGroupTxModalOpen(false)} 
                                        style={{ flex: 1, padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit" 
                                        disabled={addGroupTxMutation.isPending}
                                        style={{ flex: 2, padding: '0.75rem', borderRadius: '12px', border: 'none', background: '#064E3B', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        {addGroupTxMutation.isPending ? 'Logging...' : 'Save Entry'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: Invite Member to Existing Group */}
            <AnimatePresence>
                {isInviteMemberModalOpen && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#0F172A' }}>Invite Partner to Group</h3>
                                <button onClick={() => setIsInviteMemberModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}>
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                const email = (inviteMemberForm.email || '').trim().toLowerCase();
                                const bnxRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
                                if (!email) {
                                    setInviteMemberEmailError('Email address is required');
                                    return;
                                }
                                if (!bnxRegex.test(email)) {
                                    setInviteMemberEmailError('Only official @bnxmail.com domain addresses are accepted');
                                    return;
                                }
                                const isEnrolled = people.some(p => p.email && p.email.trim().toLowerCase() === email);
                                if (!isEnrolled) {
                                    setInviteMemberEmailError('Please select a contact from your enrolled contacts list.');
                                    return;
                                }
                                inviteMemberMutation.mutate({
                                    name: (inviteMemberForm.name || email.split('@')[0]).trim(),
                                    email,
                                    role: inviteMemberForm.role
                                });
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>
                                        Select Enrolled Contact to Invite ({people.filter(p => p.email).length} Available)
                                    </label>
                                    <select 
                                        value=""
                                        onChange={(e) => {
                                            const selectedPerson = people.find(p => String(p.id) === String(e.target.value));
                                            if (selectedPerson) {
                                                setInviteMemberForm({
                                                    name: selectedPerson.name || '',
                                                    email: selectedPerson.email || '',
                                                    role: inviteMemberForm.role
                                                });
                                                setInviteMemberEmailError('');
                                            }
                                        }}
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1.5px solid #CBD5E1', background: 'white', fontSize: '0.85rem', fontWeight: '600' }}
                                    >
                                        <option value="">-- Choose from your contacts list to auto-fill --</option>
                                        {people.filter(p => p.email).map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.email}) — {p.role_type || p.relationship || 'Contact'}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Partner Name</label>
                                    <input 
                                        placeholder="e.g. Ramesh Patel" 
                                        value={inviteMemberForm.name} 
                                        onChange={(e) => setInviteMemberForm({ ...inviteMemberForm, name: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Partner @bnxmail.com Email <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required
                                        placeholder="partner@bnxmail.com" 
                                        value={inviteMemberForm.email} 
                                        onChange={(e) => {
                                            setInviteMemberForm({ ...inviteMemberForm, email: e.target.value });
                                            setInviteMemberEmailError('');
                                        }} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: inviteMemberEmailError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                    {inviteMemberEmailError ? (
                                        <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.72rem', color: '#EF4444', fontWeight: '700' }}>{inviteMemberEmailError}</p>
                                    ) : (
                                        <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.72rem', color: '#64748B' }}>Only official @bnxmail.com accounts can receive financial invitations</p>
                                    )}
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Assigned Access Role</label>
                                    <select 
                                        value={inviteMemberForm.role} 
                                        onChange={(e) => setInviteMemberForm({ ...inviteMemberForm, role: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.85rem', fontWeight: '700' }}
                                    >
                                        <option value="member">Member (Can view ledger & contribute)</option>
                                        <option value="manager">Manager (Can record & edit transactions)</option>
                                        <option value="auditor">Auditor (Read-only financial auditor)</option>
                                    </select>
                                </div>

                                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => setIsInviteMemberModalOpen(false)} 
                                        style={{ flex: 1, padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit" 
                                        disabled={inviteMemberMutation.isPending}
                                        style={{ flex: 2, padding: '0.75rem', borderRadius: '12px', border: 'none', background: '#064E3B', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        {inviteMemberMutation.isPending ? 'Sending...' : 'Dispatch Invitation'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: Set Private Note / Money to Give */}
            <AnimatePresence>
                {privateNoteModalData && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ECFDF5', color: '#065F46', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Lock size={18} />
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#0F172A' }}>Private Member Note</h3>
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: '#059669', fontWeight: '750' }}>Direct pledge to member</p>
                                    </div>
                                </div>
                                <button onClick={() => setPrivateNoteModalData(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}>
                                    <X size={18} />
                                </button>
                            </div>

                            <div style={{ padding: '0.75rem 1rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '1.25rem' }}>
                                <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', fontWeight: '800' }}>Target Member</p>
                                <p style={{ margin: '2px 0 0', fontSize: '0.92rem', fontWeight: '900', color: '#0F172A' }}>{privateNoteModalData.name}</p>
                                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B' }}>{privateNoteModalData.email}</p>
                            </div>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                setPrivateNoteMutation.mutate({
                                    memberId: privateNoteModalData.member_id,
                                    amount: Number(privateNoteForm.amount) || 0,
                                    notes: privateNoteForm.notes
                                });
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>
                                        How much money will you give? <span style={{ color: '#EF4444' }}>*</span>
                                    </label>
                                    <input 
                                        required 
                                        type="number" 
                                        placeholder="e.g. 5000" 
                                        value={privateNoteForm.amount} 
                                        onChange={(e) => setPrivateNoteForm({ ...privateNoteForm, amount: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.95rem', fontWeight: '750' }} 
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>
                                        Private Memo / Reason (Optional)
                                    </label>
                                    <textarea 
                                        rows={2} 
                                        placeholder="e.g. For raw materials share, to be settled next Tuesday..." 
                                        value={privateNoteForm.notes} 
                                        onChange={(e) => setPrivateNoteForm({ ...privateNoteForm, notes: e.target.value })} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }} 
                                    />
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0.5rem 0.75rem', background: '#ECFDF5', borderRadius: '10px', border: '1px solid #A7F3D0' }}>
                                    <Lock size={14} style={{ color: '#065F46', flexShrink: 0 }} />
                                    <span style={{ fontSize: '0.72rem', color: '#065F46', fontWeight: '750' }}>
                                        This commitment is confidential between you and {privateNoteModalData.name}. It is hidden from other group members.
                                    </span>
                                </div>

                                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                    {selectedGroupDetails?.members?.find(m => m.id === privateNoteModalData.member_id)?.private_note && (
                                        <button 
                                            type="button" 
                                            onClick={async () => {
                                                if (await window.confirm('Remove this private note?')) {
                                                    deletePrivateNoteMutation.mutate(privateNoteModalData.member_id);
                                                }
                                            }} 
                                            disabled={deletePrivateNoteMutation.isPending}
                                            style={{ padding: '0.75rem 1rem', borderRadius: '12px', border: '1.5px solid #FECACA', background: '#FFFFFF', color: '#EF4444', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}
                                        >
                                            Remove
                                        </button>
                                    )}
                                    <button 
                                        type="button" 
                                        onClick={() => setPrivateNoteModalData(null)} 
                                        style={{ flex: 1, padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit" 
                                        disabled={setPrivateNoteMutation.isPending}
                                        style={{ flex: 2, padding: '0.75rem', borderRadius: '12px', border: 'none', background: '#064E3B', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        {setPrivateNoteMutation.isPending ? 'Saving...' : 'Save Private Note'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Proof / Bill Preview Modal */}
            <AnimatePresence>
                {proofModalUrl && (
                    <div 
                        onClick={() => setProofModalUrl(null)}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(6px)' }}
                    >
                        <Motion.div 
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95 }} 
                            animate={{ opacity: 1, scale: 1 }} 
                            exit={{ opacity: 0, scale: 0.95 }} 
                            style={{ background: 'white', width: '92%', maxWidth: '640px', borderRadius: '24px', padding: '1.75rem', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Paperclip size={18} color="#064E3B" />
                                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#0F172A' }}>{proofModalTitle || 'Transaction Bill Proof'}</h4>
                                </div>
                                <button onClick={() => setProofModalUrl(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', display: 'flex' }}>
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', borderRadius: '16px', padding: '1rem', minHeight: '320px' }}>
                                {proofModalUrl.startsWith('data:application/pdf') ? (
                                    <iframe src={proofModalUrl} title="Bill PDF" style={{ width: '100%', height: '480px', border: 'none', borderRadius: '12px' }} />
                                ) : (
                                    <img src={proofModalUrl} alt="Bill Proof" style={{ maxWidth: '100%', maxHeight: '480px', objectFit: 'contain', borderRadius: '12px' }} />
                                )}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                                <a 
                                    href={proofModalUrl} 
                                    download="bill_proof"
                                    target="_blank" 
                                    rel="noreferrer"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.65rem 1.25rem', borderRadius: '12px', background: '#064E3B', color: 'white', textDecoration: 'none', fontWeight: '750', fontSize: '0.85rem' }}
                                >
                                    <Download size={15} />
                                    Download Proof
                                </a>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default BusinessPeople;

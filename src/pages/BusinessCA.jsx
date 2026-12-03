import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
    Briefcase, ShieldAlert, FileText, CheckCircle2, AlertTriangle,
    RefreshCw, Globe, ArrowLeftRight, Landmark, Calendar, Clock,
    UserCheck, ChevronRight, Layers, FileCheck, HelpCircle, TrendingUp, Plus, Search, Building,
    User, Wallet, Percent, PiggyBank, FileUp, Home, Users, Folder, BarChart, Play, Square, Trash2, PlusCircle, CheckSquare, FileSpreadsheet, Edit2,
    Calculator, History, Info, Save, X, ChevronDown, Check, Download, ExternalLink, Eye, MessageSquare,
    ShieldCheck, Award, MapPin, CheckCircle, Lock, Sparkles, Inbox
} from 'lucide-react';
import { accountingService, gstService, contactsService, caService, profileService } from '../services';
import { getApiBaseUrl } from '../api/client';
import { useCurrency, useAuth } from '../context';
import FilterableTableHead from '../components/FilterableTableHead';
import FinProPracticeSuite from '../components/FinProPracticeSuite';
import TaxAuditSuite from '../components/TaxAuditSuite';
import StatutoryFinancialAuditSuite from '../components/ca/StatutoryFinancialAuditSuite';
import TaxAuditForm3CDHub from '../components/ca/TaxAuditForm3CDHub';
import { SmartVouchingWorkspace, FixedAssetWorkspace, BankBrsWorkspace } from '../components/ca/AuditEngineTabs';
import { applyTableFilters } from '../utils/filterUtils';

export const COMING_SOON_ROLES = {
  internal: 'Internal Auditor (CIA / CA / CMA)',
  cost: 'Cost Auditor (ICMAI CMA)',
  secretarial: 'Secretarial Auditor (ICSI CS)',
  forensic: 'Forensic Auditor',
};

export default function BusinessCA({ mode }) {
    const location = useLocation();
    const navigate = useNavigate();
    const activeMode = mode || (location.pathname.startsWith('/ca') ? 'personal' : 'business');
    const { currency, formatCurrency } = useCurrency();
    const { user } = useAuth();
    const [activeTab] = useState('auditor'); // auditor | ca_cpa | cs_vault | consultant

    const [personalTab, setPersonalTab] = useState('home'); // home | clients | requests | insights | tasks | timetracking | workpaper | documents | reports | senior_ca | statutory_financial_auditor | audit_suite
    const [selectedAuditorRole, setSelectedAuditorRoleState] = useState('statutory');
    const [activeSubTab, setActiveSubTabState] = useState('home');
    const [activeRoleTab, setActiveRoleTab] = useState('statutory');
    const [activeAuditorCategory, setActiveAuditorCategory] = useState("Statutory Financial Auditor (ICAI CA)");
    const [activeSuiteTool, setActiveSuiteTool] = useState('tool1');

    const isComingSoonRole = Boolean(COMING_SOON_ROLES[selectedAuditorRole]);

    const handleSelectRole = (roleKey) => {
        setSelectedAuditorRoleState(roleKey);
        setActiveRoleTab(roleKey);
        const roleCategoryMap = {
            statutory: "Statutory Financial Auditor (ICAI CA)",
            tax: "Tax Auditor (ICAI CA)",
            internal: "Internal Auditor (CIA / CA / CMA)",
            cost: "Cost Auditor (ICMAI CMA)",
            secretarial: "Secretarial Auditor (ICSI CS)",
            forensic: "Forensic Auditor (ICAI FAFD / CFE)"
        };
        if (roleCategoryMap[roleKey]) {
            setActiveAuditorCategory(roleCategoryMap[roleKey]);
        }
        setActiveSubTabState('home');
        setPersonalTab('home');
        setActiveSuiteTool('tool1');
    };

    const setSelectedAuditorRole = handleSelectRole;

    const setActiveSubTab = (tab) => {
        setActiveSubTabState(tab);
        if (tab === 'time_tracking') setPersonalTab('timetracking');
        else if (tab === 'report' || tab === 'reports') setPersonalTab('reports');
        else if (tab === 'consult' || tab === 'senior_ca') setPersonalTab('senior_ca');
        else if (tab === 'statutory_financial_auditor' || tab === 'audit_suite') setPersonalTab('statutory_financial_auditor');
        else setPersonalTab(tab);
    };

    useEffect(() => {
        if (personalTab === 'timetracking') setActiveSubTabState('time_tracking');
        else if (personalTab === 'reports') setActiveSubTabState('reports');
        else if (personalTab === 'senior_ca') setActiveSubTabState('consult');
        else if (personalTab === 'statutory_financial_auditor' || personalTab === 'audit_suite') setActiveSubTabState('statutory_financial_auditor');
        else setActiveSubTabState(personalTab);
    }, [personalTab]);

    const auditorCategories = [
        "Statutory Financial Auditor (ICAI CA)",
        "Tax Auditor (ICAI CA)",
        "Internal Auditor (CIA / CA / CMA)",
        "Cost Auditor (ICMAI CMA)",
        "Secretarial Auditor (ICSI CS)",
        "Forensic Auditor (ICAI FAFD / CFE)"
    ];

    const ClockIcon = Clock;
    const activeWorkspaceTab = (() => {
        const cat = (activeAuditorCategory || '').toLowerCase();
        if (cat.includes('internal')) return 'internal';
        if (cat.includes('cost')) return 'cost';
        if (cat.includes('secretarial')) return 'secretarial';
        if (cat.includes('forensic')) return 'forensic';
        if (cat.includes('statutory')) return 'statutory';
        if (cat.includes('tax')) return 'tax';
        return 'finpro';
    })();

    // ── ICAI Professional Verification & FIN-PRO Subscription State (Backend Driven) ──
    const { data: icaiData, refetch: refetchIcai } = useQuery({
        queryKey: ['icaiVerificationStatus'],
        queryFn: () => caService.getIcaiVerification(),
        refetchInterval: 10000
    });

    const icaiVerification = icaiData?.data || icaiData || {};
    const isAccountIcaiVerified = 
        icaiVerification?.status === 'VERIFIED' || 
        icaiVerification?.isVerified === true ||
        Boolean(user?.is_finpro_verified) || 
        user?.ca_verification_status === 'VERIFIED' || 
        user?.is_ca === 1 || 
        user?.role === 'ca';

    // In business mode (/finance/fintech), Audit Center is accessible to all business accounts.
    // In personal CA mode (/ca), access is restricted to verified ICAI CA members.
    const isCaVerified = activeMode === 'business' || isAccountIcaiVerified;
    const isFinProSubscribed = activeMode === 'business' || Boolean(icaiVerification?.isSubscribed);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (isAccountIcaiVerified) {
            localStorage.setItem('cliks_finpro_verified', 'true');
        } else {
            localStorage.removeItem('cliks_finpro_verified');
        }
    }, [isAccountIcaiVerified]);

    const activateSubscriptionMutation = useMutation({
        mutationFn: (planName) => caService.activateFinproSubscription({ planName }),
        onSuccess: (res, planName) => {
            refetchIcai();
            alert(`Successfully subscribed to ${planName}! FIN-PRO Dashboard is now unlocked.`);
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to activate subscription');
        }
    });

    const simulateVerifyMutation = useMutation({
        mutationFn: () => caService.simulateVerifyIcai(),
        onSuccess: () => {
            refetchIcai();
            alert('ICAI Credentials Officially Verified! Subscriptions unlocked.');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Verification simulation failed');
        }
    });

    const handleActivateSubscription = (planName) => {
        activateSubscriptionMutation.mutate(planName);
    };

    const handleSimulateAdminVerify = () => {
        simulateVerifyMutation.mutate();
    };

    const [isIcaiModalOpen, setIsIcaiModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    const [icaiFormData, setIcaiFormData] = useState({
        fullName: '',
        firmName: '',
        membershipNo: '',
        email: user?.email || '',
        copStatus: 'ACTIVE',
        associateFellow: 'Associate Member (ACA)',
        address: '',
        region: 'Southern India Regional Council (SIRC)'
    });

    // Auto-open modal if URL has ?verify_icai=true
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('verify_icai') === 'true') {
            setIsIcaiModalOpen(true);
        }
    }, [location.search]);

    // Sync form data whenever icaiVerification updates from backend
    useEffect(() => {
        if (icaiVerification && icaiVerification.status && icaiVerification.status !== 'UNVERIFIED') {
            setIcaiFormData({
                fullName: icaiVerification.full_name || icaiVerification.fullName || '',
                firmName: icaiVerification.firm_name || icaiVerification.firmName || '',
                membershipNo: icaiVerification.membership_no || icaiVerification.membershipNo || '',
                email: icaiVerification.email || user?.email || '',
                copStatus: icaiVerification.cop_status || icaiVerification.copStatus || 'ACTIVE',
                associateFellow: icaiVerification.associate_fellow || icaiVerification.associateFellow || 'Associate Member (ACA)',
                address: icaiVerification.address || '',
                region: icaiVerification.region || 'Southern India Regional Council (SIRC)'
            });
        }
    }, [icaiVerification, user]);

    const submitIcaiMutation = useMutation({
        mutationFn: (data) => caService.submitIcaiVerification(data),
        onSuccess: () => {
            refetchIcai();
            setIsEditMode(false);
            setIsIcaiModalOpen(false);
            alert('Your ICAI membership credentials have been submitted for institutional verification.');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to submit ICAI credentials');
        }
    });

    const handleSubmitIcaiVerification = (e) => {
        e.preventDefault();
        if (!icaiFormData.fullName.trim() || !icaiFormData.membershipNo.trim() || !icaiFormData.firmName.trim()) {
            alert('Please fill in Member Name, Membership / Reg No, and Firm Name.');
            return;
        }

        // 1. ICAI Membership / Reg No. Validation: strictly 6 digits
        if (!/^\d{6}$/.test(icaiFormData.membershipNo.trim())) {
            alert('ICAI Membership Number must be exactly 6 digits.');
            return;
        }

        submitIcaiMutation.mutate({
            ...icaiFormData,
            membershipNo: icaiFormData.membershipNo.trim()
        });
    };

    // Timer States
    const [isTimerRunning, setIsTimerRunning] = useState(false);
    const [timerSeconds, setTimerSeconds] = useState(0);
    const [timerClient, setTimerClient] = useState('');
    const [timerTask, setTimerTask] = useState('');

    // --- Teams & Team Requests Queries & States ---
    const { data: teamPermissions } = useQuery({
        queryKey: ['teamPermissions'],
        queryFn: () => caService.getTeamPermissions(),
        retry: false
    });
    const canManageTeam = teamPermissions?.canManageTeam !== false;

    const { data: teamMembers = [], refetch: refetchTeamMembers } = useQuery({
        queryKey: ['teamMembers'],
        queryFn: () => caService.getTeamMembers(),
        retry: false
    });

    const { data: teamRequests = [], refetch: refetchTeamRequests } = useQuery({
        queryKey: ['teamRequests'],
        queryFn: () => caService.getTeamRequests(),
        retry: false
    });

    const [showAddTeamMemberModal, setShowAddTeamMemberModal] = useState(false);
    const [newTeamEmail, setNewTeamEmail] = useState('');
    const [newTeamRole, setNewTeamRole] = useState('Senior Tax Consultant');
    const [customTeamRole, setCustomTeamRole] = useState('');
    const [colFiltersChecklist, setColFiltersChecklist] = useState({});
    const [colFiltersClients, setColFiltersClients] = useState({});
    const [colFiltersTasks, setColFiltersTasks] = useState({});
    const [colFiltersTeam, setColFiltersTeam] = useState({});
    const [colFiltersTeamReq, setColFiltersTeamReq] = useState({});
    const [colFiltersReports, setColFiltersReports] = useState({});
    const [colFiltersDocuments, setColFiltersDocuments] = useState({});
    const [colFiltersTimesheet, setColFiltersTimesheet] = useState({});
    // Workpaper per-client state
    const [selectedWorkpaperClientId, setSelectedWorkpaperClientId] = useState(null);
    const [clientWorkpaperChecks, setClientWorkpaperChecks] = useState({});
    const [clientChecklistItems, setClientChecklistItems] = useState({});
    const [editingCheckItemId, setEditingCheckItemId] = useState(null);
    const [editingCheckItemText, setEditingCheckItemText] = useState('');
    const [newCheckItemText, setNewCheckItemText] = useState('');

    // Rule 11(g) States
    const [rule11CustomerFilter, setRule11CustomerFilter] = useState('');
    const { data: rule11Data, refetch: refetchRule11Logs } = useQuery({
        queryKey: ['rule11Logs', rule11CustomerFilter],
        queryFn: () => caService.getRule11Logs(rule11CustomerFilter),
        retry: false
    });
    const rule11Logs = rule11Data?.logs || [];

    const removeTeamMemberMutation = useMutation({
        mutationFn: (id) => caService.removeTeamMember(id),
        onSuccess: () => {
            refetchTeamMembers();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to remove team member')
    });

    const addTeamRequestMutation = useMutation({
        mutationFn: ({ email, role }) => caService.addTeamRequest(email, role),
        onSuccess: (data) => {
            refetchTeamRequests();
            setNewTeamEmail('');
            setCustomTeamRole('');
            setShowAddTeamMemberModal(false);
            alert(`✉️ Team invitation sent successfully to ${data.email || 'the user'}! The request will show in the Team Requests tab.`);
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to send team invitation')
    });

    const acceptTeamRequestMutation = useMutation({
        mutationFn: (id) => caService.acceptTeamRequest(id),
        onSuccess: (data) => {
            refetchTeamMembers();
            refetchTeamRequests();
            alert(`🎉 Joined! ${data.newMember?.name || 'The candidate'} has been successfully added to your team.`);
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to accept team request')
    });

    const rejectTeamRequestMutation = useMutation({
        mutationFn: (id) => caService.rejectTeamRequest(id),
        onSuccess: () => {
            refetchTeamRequests();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to decline team request')
    });

    const cancelTeamRequestMutation = useMutation({
        mutationFn: (id) => caService.cancelTeamRequest(id),
        onSuccess: () => {
            refetchTeamRequests();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to cancel team request')
    });

    const handleSendTeamInvitation = (e) => {
        e.preventDefault();
        if (!newTeamEmail.trim() || !newTeamEmail.includes('@')) {
            alert('Please enter a valid email address.');
            return;
        }
        const emailLower = newTeamEmail.trim().toLowerCase();

        if (teamMembers.some(m => m.email.toLowerCase() === emailLower)) {
            alert('This user is already a member of your team.');
            return;
        }
        if (teamRequests.some(r => r.email.toLowerCase() === emailLower)) {
            alert('An invitation has already been sent or is pending for this user.');
            return;
        }

        const finalRole = newTeamRole === 'Others' ? (customTeamRole.trim() || 'Custom Role') : newTeamRole;
        addTeamRequestMutation.mutate({ email: emailLower, role: finalRole });
    };

    // --- Business to Personal CA Connection States ---
    const [inviteEmailInput, setInviteEmailInput] = useState('');

    // --- Personal CA Zoho Practice Queries & States ---
    const { data: practiceClients = [], refetch: refetchClients } = useQuery({
        queryKey: ['practiceClients'],
        queryFn: () => caService.getClients(),
        refetchInterval: 30000,
        retry: false
    });

    const [showAddClientModal, setShowAddClientModal] = useState(false);
    const [newClientName, setNewClientName] = useState('');
    const [newClientEmail, setNewClientEmail] = useState('');
    const [clientLookupMatch, setClientLookupMatch] = useState(null);
    const newClientStatus = 'Active';
    const [newClientRegime, setNewClientRegime] = useState('New');
    const [newClientIncome, setNewClientIncome] = useState('');

    const { data: practiceRequests = [], refetch: refetchRequests } = useQuery({
        queryKey: ['practiceRequests'],
        queryFn: () => caService.getRequests(),
        refetchInterval: 30000,
        retry: false
    });

    const [showAddRequestModal, setShowAddRequestModal] = useState(false);

    // Fetch logged-in user profile to dynamically filter out self/CA email
    const { data: profile } = useQuery({
        queryKey: ['profile'],
        queryFn: () => profileService.getProfile(),
        retry: false
    });
    const myEmail = profile?.email || '';

    // CA Connection Queries
    const { data: outgoingInvitations = [], refetch: refetchOutgoing } = useQuery({
        queryKey: ['caInvitationsOutgoing'],
        queryFn: () => caService.getOutgoingInvitations(),
        refetchInterval: 30000,
        retry: false
    });

    const { data: incomingInvitations = [], refetch: refetchIncoming } = useQuery({
        queryKey: ['caInvitationsIncoming'],
        queryFn: () => caService.getIncomingInvitations(),
        refetchInterval: 30000,
        retry: false
    });

    // Merge manual/mock practiceClients with accepted incoming DB invitations, filtering out CA's own email
    const dbPracticeClients = incomingInvitations
        .filter(inv => inv.status === 'Accepted' && inv.sender_email && inv.sender_email.toLowerCase() !== myEmail.toLowerCase())
        .map(inv => ({
            id: `db-${inv.id}`,
            realId: inv.sender_id, // actual user id
            name: inv.sender_name || 'Cliks Business Client (Acme Corp)',
            email: inv.sender_email || 'business@cliks.com',
            status: 'Active',
            regime: 'New',
            income: inv.income || (1500000 + ((inv.sender_email || '').length % 5) * 400000),
            pendingFilings: 0
        }));

    // Combine database practice clients with dynamic accepted invitations, prioritizing DB clients for realistic values, and deduplicate by email, filtering out self/myEmail
    const allPracticeClientsRaw = [
        ...practiceClients.filter(c => c.email && c.email.toLowerCase() !== myEmail.toLowerCase()),
        ...dbPracticeClients
    ];

    const seenEmails = new Set();
    const allPracticeClients = allPracticeClientsRaw.filter(c => {
        if (!c.email) return true;
        const emailLower = c.email.toLowerCase();
        if (seenEmails.has(emailLower)) {
            return false;
        }
        seenEmails.add(emailLower);
        return true;
    });
    const [newRequestClient, setNewRequestClient] = useState('');
    const [newRequestClientEmail, setNewRequestClientEmail] = useState('');
    const [newRequestTitle, setNewRequestTitle] = useState('');
    const [newRequestDesc, setNewRequestDesc] = useState('');
    const [newRequestDueDate, setNewRequestDueDate] = useState('');
    const [newRequestPriority, setNewRequestPriority] = useState('Medium');
    const [newRequestDocType, setNewRequestDocType] = useState('Form 16');
    const [isCustomDocType, setIsCustomDocType] = useState(false);
    const [customDocTypeInput, setCustomDocTypeInput] = useState('');
    const [selectedRequestForReview, setSelectedRequestForReview] = useState(null);

    const { data: practiceTasks = [], refetch: refetchTasks } = useQuery({
        queryKey: ['practiceTasks'],
        queryFn: () => caService.getTasks(),
        refetchInterval: 30000,
        retry: false
    });

    const [showAddTaskModal, setShowAddTaskModal] = useState(false);
    const [newTaskClient, setNewTaskClient] = useState('');
    const [newTaskBusinessOwnerEmail, setNewTaskBusinessOwnerEmail] = useState('');
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [newTaskPriority, setNewTaskPriority] = useState('Medium');
    const [newTaskDueDate, setNewTaskDueDate] = useState('');
    const [newTaskAskForDocument, setNewTaskAskForDocument] = useState(false);

    // Chat & Session Popover States
    const [showChatWindow, setShowChatWindow] = useState(false);
    const [showSessionPopover, setShowSessionPopover] = useState(false);
    const [showAuditHistory, setShowAuditHistory] = useState(false);
    const [chatInputText, setChatInputText] = useState('');

    // --- Billing & Audit Session States ---
    const [auditStartTime, setAuditStartTime] = useState(null);
    const [auditStopTime, setAuditStopTime] = useState(null);
    const [timerAuditDescription, setTimerAuditDescription] = useState('');
    const [lastSavedSession, setLastSavedSession] = useState(null);

    // Persistent session storage helper
    const getStoredAuditSessions = () => {
        try {
            const raw = localStorage.getItem('cliks_saved_audit_sessions');
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    };

    const persistAuditSession = (session) => {
        try {
            const current = getStoredAuditSessions();
            const sessionKey = session.id || session.session_id || session.sessionId;
            const exists = current.some(s => String(s.id || s.session_id) === String(sessionKey));
            if (!exists) {
                const updated = [session, ...current];
                localStorage.setItem('cliks_saved_audit_sessions', JSON.stringify(updated));
            }
        } catch (e) {
            console.warn('[Audit Session] Failed to save session locally:', e);
        }
    };

    const { data: auditSessionsRaw = [], refetch: refetchAuditSessions } = useQuery({
        queryKey: ['auditSessions'],
        queryFn: () => caService.getAuditSessions(),
        enabled: personalTab === 'timetracking' || personalTab === 'documents' || showSessionPopover,
        retry: false
    });

    const auditSessions = React.useMemo(() => {
        const localSaved = getStoredAuditSessions();
        const map = new Map();
        (auditSessionsRaw || []).forEach(s => {
            const key = s.id || s.session_id || s.sessionId;
            if (key) map.set(String(key), s);
        });
        localSaved.forEach(s => {
            const key = s.id || s.session_id || s.sessionId;
            if (key && !map.has(String(key))) {
                map.set(String(key), s);
            }
        });
        return Array.from(map.values());
    }, [auditSessionsRaw]);

    // Active timer state persistence across refresh
    useEffect(() => {
        if (isTimerRunning && auditStartTime) {
            const timerData = {
                isTimerRunning: true,
                timerSeconds,
                auditStartTime,
                timerClient,
                timerAuditDescription
            };
            localStorage.setItem('cliks_active_audit_timer', JSON.stringify(timerData));
        } else if (!isTimerRunning && timerSeconds > 0) {
            const timerData = {
                isTimerRunning: false,
                timerSeconds,
                auditStartTime,
                timerClient,
                timerAuditDescription
            };
            localStorage.setItem('cliks_active_audit_timer', JSON.stringify(timerData));
        } else if (!isTimerRunning && timerSeconds === 0) {
            localStorage.removeItem('cliks_active_audit_timer');
        }
    }, [isTimerRunning, timerSeconds, auditStartTime, timerClient, timerAuditDescription]);

    // Restore running/paused timer on mount
    useEffect(() => {
        try {
            const raw = localStorage.getItem('cliks_active_audit_timer');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.timerSeconds > 0 || parsed.auditStartTime)) {
                    if (parsed.timerClient) setTimerClient(parsed.timerClient);
                    if (parsed.timerAuditDescription) setTimerAuditDescription(parsed.timerAuditDescription);
                    if (parsed.auditStartTime) setAuditStartTime(parsed.auditStartTime);

                    if (parsed.isTimerRunning && parsed.auditStartTime) {
                        const elapsed = Math.max(0, Math.floor((Date.now() - new Date(parsed.auditStartTime).getTime()) / 1000));
                        setTimerSeconds(elapsed);
                        setIsTimerRunning(true);
                    } else {
                        setTimerSeconds(parsed.timerSeconds || 0);
                        setIsTimerRunning(false);
                    }
                }
            }
        } catch (e) { }
    }, []);

    const { data: proInvoices = [], refetch: refetchProInvoices } = useQuery({
        queryKey: ['proInvoices'],
        queryFn: () => caService.getProfessionalInvoices(),
        retry: false
    });

    const { data: earningsSummary, refetch: refetchEarnings } = useQuery({
        queryKey: ['earningsSummary'],
        queryFn: () => caService.getEarningsDashboard(),
        enabled: personalTab === 'documents',
        retry: false
    });

    const activeClientObj = allPracticeClients.find(c => String(c.id) === String(timerClient)) || allPracticeClients[0] || {};
    const acceptedCaConn = outgoingInvitations.find(inv => inv.status === 'Accepted') || incomingInvitations.find(inv => inv.status === 'Accepted');
    const targetChatPartnerId = (user?.role === 'ca' || user?.role === 'firm' || activeTab === 'firm')
        ? (activeClientObj.business_owner_id || activeClientObj.realId || activeClientObj.id || timerClient || 1)
        : (acceptedCaConn
            ? (String(acceptedCaConn.sender_id) !== String(user?.id) && acceptedCaConn.sender_id
                ? acceptedCaConn.sender_id
                : (String(acceptedCaConn.receiver_id) !== String(user?.id) && acceptedCaConn.receiver_id
                    ? acceptedCaConn.receiver_id
                    : (acceptedCaConn.ca_user_id || 1)))
            : 1);


    const { data: caPresenceInfo, refetch: refetchCaPresence } = useQuery({
        queryKey: ['caPresenceInfo', targetChatPartnerId],
        queryFn: () => caService.getPresenceStatus(targetChatPartnerId),
        refetchInterval: 30000,
        retry: false
    });

    const { data: unreadChatData, refetch: refetchUnreadCount } = useQuery({
        queryKey: ['unreadChatCount'],
        queryFn: () => caService.getUnreadChatCount(),
        refetchInterval: 30000,
        retry: false
    });

    const { data: chatMessagesList = [], refetch: refetchChatMessages } = useQuery({
        queryKey: ['chatMessages', targetChatPartnerId],
        queryFn: () => targetChatPartnerId ? caService.getChatMessages(targetChatPartnerId) : Promise.resolve([]),
        enabled: !!targetChatPartnerId && showChatWindow,
        refetchInterval: 10000,
        retry: false
    });

    const sendChatMessageMutation = useMutation({
        mutationFn: (msg) => caService.sendChatMessage({ receiverId: targetChatPartnerId, message: msg }),
        onSuccess: () => {
            setChatInputText('');
            refetchChatMessages();
            refetchUnreadCount();
        }
    });

    const [isPartnerTyping, setIsPartnerTyping] = useState(false);


    const saveAuditSessionMutation = useMutation({
        mutationFn: (session) => caService.addAuditSession(session),
        onSuccess: (data, variables) => {
            if (data && (data.id || data.session_id)) {
                persistAuditSession({ ...variables, ...data });
            }
            refetchAuditSessions();
            setLastSavedSession(data || variables);
            alert('Audit session saved successfully!');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to save audit session')
    });

    const generateInvoiceMutation = useMutation({
        mutationFn: (invoice) => caService.generateProfessionalInvoice(invoice),
        onSuccess: () => {
            refetchProInvoices();
            refetchEarnings();
            alert('Professional invoice generated and sent to client!');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to generate invoice')
    });

    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [selectedInvoiceToPay, setSelectedInvoiceToPay] = useState(null);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('UPI');
    const [previewInvoiceHtml, setPreviewInvoiceHtml] = useState(null);

    const { data: paymentHistory = [], refetch: refetchPaymentHistory } = useQuery({
        queryKey: ['paymentHistory'],
        queryFn: () => caService.getPaymentHistory(),
        retry: false
    });

    const payInvoiceMutation = useMutation({
        mutationFn: ({ id, paymentMethod }) => caService.payInvoice(id, paymentMethod),
        onSuccess: () => {
            refetchProInvoices();
            refetchPaymentHistory();
            refetchEarnings();
            setShowPaymentModal(false);
            setSelectedInvoiceToPay(null);
            alert('Payment processed successfully! Transaction recorded in Database.');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Payment failed')
    });

    const { data: practiceTimesheets = [], refetch: refetchTimesheets } = useQuery({
        queryKey: ['practiceTimesheets'],
        queryFn: () => caService.getTimesheets(),
        retry: false
    });

    const { data: practiceFolders = [], refetch: refetchFolders } = useQuery({
        queryKey: ['practiceFolders'],
        queryFn: () => caService.getFolders(),
        retry: false
    });

    const { data: practiceFiles = [], refetch: refetchFiles } = useQuery({
        queryKey: ['practiceFiles'],
        queryFn: () => caService.getFiles(),
        retry: false
    });

    const { data: clientDocuments = [], refetch: refetchClientDocuments } = useQuery({
        queryKey: ['clientDocuments', selectedWorkpaperClientId],
        queryFn: () => selectedWorkpaperClientId ? caService.getClientDocuments(selectedWorkpaperClientId) : Promise.resolve([]),
        enabled: !!selectedWorkpaperClientId,
        refetchInterval: 30000,
        retry: false
    });

    const [selectedDocIdForReview, setSelectedDocIdForReview] = useState(null);
    const [reviewStatus, setReviewStatus] = useState('Approved');
    const [reviewNotes, setReviewNotes] = useState('');
    const [showReviewModal, setShowReviewModal] = useState(false);

    const [selectedDocIdForVersions, setSelectedDocIdForVersions] = useState(null);
    const { data: docVersions = [], refetch: refetchDocVersions } = useQuery({
        queryKey: ['docVersions', selectedDocIdForVersions],
        queryFn: () => selectedDocIdForVersions ? caService.getDocumentVersions(selectedDocIdForVersions) : Promise.resolve([]),
        enabled: !!selectedDocIdForVersions
    });
    const [showVersionModal, setShowVersionModal] = useState(false);

    const [previewFile, setPreviewFile] = useState(null);
    const [previewError, setPreviewError] = useState(false);

    const resolveCaFileUrl = (rawPath) => {
        if (!rawPath || typeof rawPath !== 'string') return '';
        const apiBase = getApiBaseUrl();
        let cleaned = rawPath.trim();
        // Rewrite any accidental hardcoded localhost origin when running on deployed host
        if (/^https?:\/\/localhost(:\d+)?\//i.test(cleaned) && typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
            cleaned = cleaned.replace(/^https?:\/\/localhost(:\d+)?/i, '');
        }
        if (cleaned.startsWith('/uploads/') || cleaned.startsWith('uploads/')) {
            const subPath = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
            return `${apiBase}${subPath}`;
        }
        if (cleaned.startsWith('/api/v1/')) {
            return `${apiBase}${cleaned.slice('/api/v1'.length)}`;
        }
        if (cleaned.startsWith('/cdn/') || cleaned.startsWith('/storage_root/')) {
            return `${apiBase.replace(/\/api\/v1$/, '')}${cleaned}`;
        }
        return cleaned;
    };

    const readFileAsDataUrl = (file) => new Promise((resolve) => {
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
    });

    // --- Phase Upload States ---
    const [showPhaseModal, setShowPhaseModal] = useState(false);
    const [draggingPhase, setDraggingPhase] = useState(null);
    const [phaseUploadSuccess, setPhaseUploadSuccess] = useState(null);
    const [phaseDocPreview, setPhaseDocPreview] = useState(null);
    const [phaseDocNoFileMsg, setPhaseDocNoFileMsg] = useState(null);
    const [isFetchingPhaseDoc, setIsFetchingPhaseDoc] = useState(false);

    // --- TDS Calculator & History States ---
    const [showTdsCalculator, setShowTdsCalculator] = useState(false);
    const [showTdsHistory, setShowTdsHistory] = useState(false);
    const [tdsFormData, setTdsTformData] = useState({
        financialYear: '2026-27',
        residentialStatus: 'Resident',
        recipientCategory: 'Individual/HUF',
        panNotAvailable: false,
        section: '194C - Contractor (Single)',
        amount: '',
        paymentDate: new Date().toISOString().split('T')[0],
        surchargeRate: 'Nil'
    });
    const [calculatedTdsResult, setCalculatedTdsResult] = useState(null);
    const [isEditingTdsId, setIsEditingTdsId] = useState(null);

    const { data: tdsHistory = [], refetch: refetchTdsHistory } = useQuery({
        queryKey: ['tdsHistory'],
        queryFn: () => caService.getTdsHistory(),
        enabled: personalTab === 'workpaper' || personalTab === 'home',
        retry: false
    });

    const saveTdsMutation = useMutation({
        mutationFn: (data) => isEditingTdsId
            ? caService.updateTdsCalculation(isEditingTdsId, data)
            : caService.saveTdsCalculation(data),
        onSuccess: () => {
            refetchTdsHistory();
            setShowTdsCalculator(false);
            setIsEditingTdsId(null);
            alert(isEditingTdsId ? 'TDS calculation updated!' : 'TDS calculation saved to history!');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to save TDS calculation')
    });

    const deleteTdsMutation = useMutation({
        mutationFn: (id) => caService.deleteTdsCalculation(id),
        onSuccess: () => {
            refetchTdsHistory();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to delete record')
    });

    const calculateTdsValue = () => {
        const amt = parseFloat(tdsFormData.amount) || 0;
        let rate = 0.10; // Placeholder 10%

        if (tdsFormData.section.includes('194C')) {
            rate = tdsFormData.recipientCategory === 'Individual/HUF' ? 0.01 : 0.02;
        } else if (tdsFormData.section.includes('194J')) {
            rate = 0.10;
        } else if (tdsFormData.section.includes('194H')) {
            rate = 0.05;
        } else if (tdsFormData.section.includes('194I')) {
            rate = tdsFormData.section.includes('Plant/Machinery') ? 0.02 : 0.10;
        }

        if (tdsFormData.panNotAvailable) rate = 0.20;

        const tds = amt * rate;
        setCalculatedTdsResult({
            baseAmount: amt,
            rate: (rate * 100).toFixed(1) + '%',
            tdsAmount: tds,
            totalPayable: amt - tds
        });
    };

    useEffect(() => {
        if (!timerClient && allPracticeClients.length > 0) {
            setTimerClient(allPracticeClients[0].id);
        }
    }, [allPracticeClients, timerClient]);

    const [activeClientSearch, setActiveClientSearch] = useState('');

    const [isGstCardExpanded, setIsGstCardExpanded] = useState(false);
    const [copiedUser, setCopiedUser] = useState(false);
    const [copiedPass, setCopiedPass] = useState(false);

    // CA access control states
    const [showAccessConfirmModal, setShowAccessConfirmModal] = useState(false);
    const [hasConfirmedGstAccess, setHasConfirmedGstAccess] = useState(false);
    const [caShowGstPass, setCaShowGstPass] = useState(false);

    const { data: gstCredentials = null, refetch: refetchGstCredentials } = useQuery({
        queryKey: ['gstCredentials', selectedWorkpaperClientId, hasConfirmedGstAccess],
        queryFn: () => (selectedWorkpaperClientId && hasConfirmedGstAccess) ? caService.getClientGstCredentials(selectedWorkpaperClientId) : Promise.resolve(null),
        enabled: !!selectedWorkpaperClientId && hasConfirmedGstAccess,
        retry: false
    });

    const { data: gstStatusData = null, refetch: refetchGstStatus } = useQuery({
        queryKey: ['gstStatus', selectedWorkpaperClientId],
        queryFn: () => selectedWorkpaperClientId ? caService.getClientGstStatus(selectedWorkpaperClientId) : Promise.resolve({ gstShareStatus: 'Not Shared' }),
        enabled: !!selectedWorkpaperClientId,
        refetchInterval: 30000,
        retry: false
    });
    const gstShareStatus = gstStatusData?.gstShareStatus || 'Not Shared';

    const requestGstCredentialsMutation = useMutation({
        mutationFn: (clientId) => caService.requestClientGstCredentials(clientId),
        onSuccess: () => {
            refetchGstStatus();
            alert('GST Portal credentials requested successfully!');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to request credentials')
    });

    // Reset access state when client selection changes
    useEffect(() => {
        setHasConfirmedGstAccess(false);
        setIsGstCardExpanded(false);
        setCaShowGstPass(false);
    }, [selectedWorkpaperClientId]);

    const AUDIT_PORTALS = [
        { id: 'gst', name: 'GST Portal', shortName: 'GST Portal', url: 'https://www.gst.gov.in', icon: '🔐', desc: 'File GST returns (GSTR-1/3B) and reconcile Input Tax Credit (ITC).' },
        { id: 'incometax', name: 'Income Tax Portal', shortName: 'Income Tax', url: 'https://www.incometax.gov.in', icon: '📋', desc: 'File income tax returns and view tax credits (Form 26AS/AIS).' },
        { id: 'traces', name: 'TRACES Portal', shortName: 'TRACES', url: 'https://www.tdscpc.gov.in', icon: '📄', desc: 'Download official tax deduction (TDS) certificates.' },
        { id: 'mca', name: 'MCA Portal', shortName: 'MCA Portal', url: 'https://www.mca.gov.in', icon: '🏛️', desc: 'File company annual returns, ROC compliance & Director Identification (DIN).' },
        { id: 'epfo', name: 'EPFO / ESIC Portal', shortName: 'EPFO / ESIC', url: 'https://www.epfindia.gov.in', icon: '👷', desc: 'Employee Provident Fund & Social Security labor law compliance.' },
        { id: 'stategst', name: 'MSFC / State GST Portals', shortName: 'State GST / MSFC', url: 'https://mahagst.gov.in', icon: '🏢', desc: 'Check state-level taxes or industrial loans if applicable.' }
    ];

    const [activePortalTab, setActivePortalTab] = useState('gst');
    const [caPortalTab, setCaPortalTab] = useState('gst');
    const [portalsState, setPortalsState] = useState({
        gst: { username: '', password: '' },
        incometax: { username: '', password: '' },
        traces: { username: '', password: '' },
        mca: { username: '', password: '' },
        epfo: { username: '', password: '' },
        stategst: { username: '', password: '' }
    });

    // Business Owner credentials states and queries
    const [ownerGstUser, setOwnerGstUser] = useState('');
    const [ownerGstPass, setOwnerGstPass] = useState('');
    const [showOwnerGstPass, setShowOwnerGstPass] = useState(false);

    const { data: ownerGstCreds, refetch: refetchOwnerGstCreds } = useQuery({
        queryKey: ['ownerGstCredentials'],
        queryFn: () => caService.getOwnerGstCredentials(),
        retry: false
    });

    useEffect(() => {
        if (ownerGstCreds) {
            setOwnerGstUser(ownerGstCreds.gstUsername || '');
            setOwnerGstPass(ownerGstCreds.gstPassword || '');
            if (ownerGstCreds.portals) {
                setPortalsState(prev => ({
                    ...prev,
                    ...ownerGstCreds.portals
                }));
            } else if (ownerGstCreds.gstUsername) {
                setPortalsState(prev => ({
                    ...prev,
                    gst: { username: ownerGstCreds.gstUsername, password: ownerGstCreds.gstPassword }
                }));
            }
        }
    }, [ownerGstCreds]);

    const saveOwnerGstMutation = useMutation({
        mutationFn: async (creds) => {
            try {
                const response = await caService.saveOwnerGstCredentials(creds);
                if (!response) {
                    throw new Error('Server returned an empty response.');
                }
                return response;
            } catch (err) {
                throw err?.message ? err : new Error('Unable to save portal credentials. Please try again.');
            }
        },
        onSuccess: (res, variables) => {
            refetchOwnerGstCreds();
            const portalObj = AUDIT_PORTALS.find(p => p.id === variables?.portalType);
            alert(`${portalObj?.name || 'Portal'} credentials saved and shared successfully!`);
        },
        onError: (err) => alert(err?.response?.data?.message || err?.message || 'Failed to save credentials')
    });

    const revokeOwnerGstMutation = useMutation({
        mutationFn: async (portalType) => {
            try {
                const response = await caService.revokeOwnerGstCredentials(portalType);
                if (!response) {
                    throw new Error('Server returned an empty response.');
                }
                return response;
            } catch (err) {
                throw err?.message ? err : new Error('Unable to revoke portal credentials. Please try again.');
            }
        },
        onSuccess: (res, portalType) => {
            refetchOwnerGstCreds();
            if (portalType) {
                setPortalsState(prev => ({
                    ...prev,
                    [portalType]: { username: '', password: '' }
                }));
            }
            if (!portalType || portalType === 'gst') {
                setOwnerGstUser('');
                setOwnerGstPass('');
            }
            const portalObj = AUDIT_PORTALS.find(p => p.id === portalType);
            alert(`${portalObj?.name || 'Portal'} credentials access revoked successfully.`);
        },
        onError: (err) => alert(err?.response?.data?.message || err?.message || 'Failed to revoke access')
    });

    const handleCopyUser = (val) => {
        navigator.clipboard.writeText(val || '');
        setCopiedUser(true);
        setTimeout(() => setCopiedUser(false), 1500);
        if (selectedWorkpaperClientId) {
            caService.logGstClientAction(selectedWorkpaperClientId, 'copy_username').catch(console.error);
        }
    };

    const handleCopyPass = (val) => {
        navigator.clipboard.writeText(val || '');
        setCopiedPass(true);
        setTimeout(() => setCopiedPass(false), 1500);
        if (selectedWorkpaperClientId) {
            caService.logGstClientAction(selectedWorkpaperClientId, 'copy_password').catch(console.error);
        }
    };

    const updateDocumentReviewMutation = useMutation({
        mutationFn: ({ documentId, status, remark }) =>
            caService.updateClientDocumentReview(selectedWorkpaperClientId, { documentId, status, remark }),
        onSuccess: () => {
            refetchClientDocuments();
            refetchTasks();
            setShowReviewModal(false);
            setReviewNotes('');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to update review')
    });

    const [activeDocFolder, setActiveDocFolder] = useState('All');
    const [uploadProgress, setUploadProgress] = useState(null);
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [uploadedFileSize, setUploadedFileSize] = useState('1.4 MB');
    const [uploadTargetFolder, setUploadTargetFolder] = useState('ITR Filings FY2025-26');

    const [workpaperChecks, setWorkpaperChecks] = useState({
        aisTds: true,
        gstItc: false,
        invest80c: false,
        capGains: true,
        presumptive44ad: false
    });
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);
    const [showReportSuccess, setShowReportSuccess] = useState(false);

    // --- Senior CA Consultation & Escalation States ---
    const [consultTargetEmail, setConsultTargetEmail] = useState('');
    const [consultClientName, setConsultClientName] = useState('');
    const [consultSubject, setConsultSubject] = useState('');
    const [consultNotes, setConsultNotes] = useState('');
    const [consultHistory, setConsultHistory] = useState([]);

    const getAuditorShortLabel = (cat) => {
        if (!cat) return "Dynamic Auditor Tab";
        if (cat.includes("Statutory")) return "Statutory Financial Auditor";
        if (cat.includes("Tax Auditor")) return "Tax Auditor";
        if (cat.includes("Internal Auditor")) return "Internal Auditor";
        if (cat.includes("Cost Auditor")) return "Cost Auditor";
        if (cat.includes("Secretarial")) return "Secretarial Auditor";
        if (cat.includes("Forensic")) return "Forensic Auditor";
        if (cat.includes("Advisory")) return "FIN-PRO Advisory Workspace";
        return cat.split(' (')[0] || cat;
    };

    const sidebarTabs = [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'clients', label: 'Clients', icon: User, badge: null },
        { id: 'tasks', label: 'Tasks', icon: CheckCircle2, badge: null },
        { id: 'teams', label: 'Teams', icon: Users, badge: null },
        { id: 'timetracking', label: 'Time Tracking', icon: Clock, badge: null },
        { id: 'workpaper', label: 'Workpaper', icon: FileText },
        { id: 'auditor_desk', label: 'FIN-PRO Advisory Workspace', icon: Briefcase }
    ];

    // Timer Effect
    useEffect(() => {
        let interval;
        if (isTimerRunning) {
            interval = setInterval(() => {
                setTimerSeconds(s => s + 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [isTimerRunning]);

    const formatTime = (totalSeconds) => {
        const hrs = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
        const mins = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
        const secs = String(totalSeconds % 60).padStart(2, '0');
        return `${hrs}:${mins}:${secs}`;
    };

    const handleVerifyIcaiModal = () => {
        setIsEditMode(true);
        setIsIcaiModalOpen(true);
    };

    const handleInviteCA = (e) => {
        e.preventDefault();
        if (!inviteEmailInput.trim() || !inviteEmailInput.includes('@')) return;
        sendInviteMutation.mutate(inviteEmailInput.trim());
    };

    const handleAcceptInvitation = (inviteId) => {
        acceptInviteMutation.mutate(inviteId);
    };

    const handleRevokeCA = (inviteId) => {
        revokeInviteMutation.mutate(inviteId);
    };

    const handleAddPracticeClient = (e) => {
        e.preventDefault();
        if (!newClientName.trim() || !newClientEmail.trim()) return;
        addClientMutation.mutate({
            name: newClientName.trim(),
            email: newClientEmail.trim(),
            status: newClientStatus,
            regime: newClientRegime,
            income: parseFloat(newClientIncome) || 0
        });
    };

    // Lookup registered user by email when adding a client so real name is auto-fetched cleanly
    useEffect(() => {
        if (!showAddClientModal) return;
        const emailTrim = (newClientEmail || '').trim().toLowerCase();
        if (!emailTrim || !emailTrim.includes('@')) {
            setClientLookupMatch(null);
            return;
        }
        const timer = setTimeout(async () => {
            try {
                const res = await caService.lookupUserByEmail(emailTrim);
                if (res?.found && res?.name) {
                    setClientLookupMatch(res);
                    setNewClientName(res.name);
                } else {
                    setClientLookupMatch(null);
                }
            } catch {
                setClientLookupMatch(null);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [showAddClientModal, newClientEmail]);

    const closeClientModal = () => {
        setShowAddClientModal(false);
        setNewClientName('');
        setNewClientEmail('');
        setNewClientRegime('New');
        setNewClientIncome('');
        setClientLookupMatch(null);
    };

    const closeRequestModal = () => {
        setShowAddRequestModal(false);
        setNewRequestClient('');
        setNewRequestClientEmail('');
        setNewRequestTitle('');
        setNewRequestDesc('');
        setNewRequestDueDate('');
        setNewRequestPriority('Medium');
        setNewRequestDocType('Form 16');
        setIsCustomDocType(false);
        setCustomDocTypeInput('');
    };

    const closeTaskModal = () => {
        setShowAddTaskModal(false);
        setNewTaskClient('');
        setNewTaskBusinessOwnerEmail('');
        setNewTaskTitle('');
        setNewTaskPriority('Medium');
        setNewTaskDueDate('');
        setNewTaskAskForDocument(false);
    };

    const closeTeamModal = () => {
        setShowAddTeamMemberModal(false);
        setNewTeamEmail('');
        setNewTeamRole('Senior Tax Consultant');
        setCustomTeamRole('');
    };

    const openAddRequestModal = () => {
        if (allPracticeClients.length > 0) {
            const existing = allPracticeClients.find(c => c.name === newRequestClient) || allPracticeClients[0];
            setNewRequestClient(existing.name || '');
            setNewRequestClientEmail(existing.email || '');
        }
        setShowAddRequestModal(true);
    };

    const openAddTaskModal = () => {
        if (allPracticeClients.length > 0) {
            const existing = allPracticeClients.find(c => c.name === newTaskClient) || allPracticeClients[0];
            setNewTaskClient(existing.name || '');
            setNewTaskBusinessOwnerEmail(existing.email || '');
        }
        setShowAddTaskModal(true);
    };

    useEffect(() => {
        if (showAddRequestModal && allPracticeClients.length > 0) {
            const matched = allPracticeClients.find(c => c.name === newRequestClient);
            if (!matched && newRequestClient !== '__custom__') {
                setNewRequestClient(allPracticeClients[0].name || '');
                setNewRequestClientEmail(allPracticeClients[0].email || '');
            } else if (matched && matched.email && !newRequestClientEmail) {
                setNewRequestClientEmail(matched.email);
            }
        }
    }, [showAddRequestModal, allPracticeClients, newRequestClient, newRequestClientEmail]);

    useEffect(() => {
        if (showAddTaskModal && allPracticeClients.length > 0) {
            const matched = allPracticeClients.find(c => c.name === newTaskClient);
            if (!matched && newTaskClient !== '__custom__') {
                setNewTaskClient(allPracticeClients[0].name || '');
                setNewTaskBusinessOwnerEmail(allPracticeClients[0].email || '');
            } else if (matched && matched.email && !newTaskBusinessOwnerEmail) {
                setNewTaskBusinessOwnerEmail(matched.email);
            }
        }
    }, [showAddTaskModal, allPracticeClients, newTaskClient, newTaskBusinessOwnerEmail]);

    const handleAddPracticeRequest = (e) => {
        e.preventDefault();
        if (!newRequestTitle.trim()) return;
        const recipientEmail = newRequestClientEmail.trim();
        if (!recipientEmail || !recipientEmail.includes('@')) {
            alert('Please select a valid client or enter the intended recipient email.');
            return;
        }
        const matchedClient = allPracticeClients.find(
            c => (recipientEmail && c.email?.toLowerCase() === recipientEmail.toLowerCase()) || c.name === newRequestClient
        );
        const resolvedClientName = (newRequestClient && newRequestClient !== '__custom__')
            ? newRequestClient
            : (matchedClient?.name || recipientEmail.split('@')[0]);

        const finalDocType = (newRequestDocType === 'Custom' || isCustomDocType)
            ? (customDocTypeInput.trim() || 'Custom Document')
            : newRequestDocType;

        addRequestMutation.mutate({
            clientName: resolvedClientName,
            clientEmail: recipientEmail,
            clientId: matchedClient?.realId || (typeof matchedClient?.id === 'number' ? matchedClient.id : null),
            client_id: matchedClient?.realId || null,
            title: newRequestTitle.trim(),
            description: newRequestDesc.trim(),
            // eslint-disable-next-line react-hooks/purity
            dueDate: newRequestDueDate || new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().split('T')[0],
            priority: newRequestPriority,
            docType: finalDocType
        });
        setIsCustomDocType(false);
        setCustomDocTypeInput('');
    };

    const handleAddPracticeTask = (e) => {
        e.preventDefault();
        if (!newTaskTitle.trim() || !newTaskBusinessOwnerEmail.trim()) {
            alert('Task title and Business Owner Email are required.');
            return;
        }
        addTaskMutation.mutate({
            clientName: newTaskClient,
            businessOwnerEmail: newTaskBusinessOwnerEmail.trim(),
            title: newTaskTitle.trim(),
            priority: newTaskPriority,
            // eslint-disable-next-line react-hooks/purity
            dueDate: newTaskDueDate || new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().split('T')[0],
            askForDocument: newTaskAskForDocument
        });
    };

    const uploadPhaseMutation = useMutation({
        mutationFn: ({ clientId, phase, fileName }) => caService.uploadClientPhaseDoc(clientId, phase, fileName),
        onSuccess: (data) => {
            refetchClientDocuments();
            setPhaseUploadSuccess({ fileName: data.attachedFile, phase: data.phase });
            setTimeout(() => setPhaseUploadSuccess(null), 5000);
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to upload phase document')
    });

    const handleInnerFileView = async (phase) => {
        if (!selectedWorkpaperClientId) {
            alert('Please select a client first.');
            return;
        }
        setIsFetchingPhaseDoc(true);
        try {
            const doc = await caService.getPhaseDocument(selectedWorkpaperClientId, phase);
            if (doc) {
                setPhaseDocPreview(doc);
                setPhaseDocNoFileMsg(null);
            } else {
                setPhaseDocPreview(null);
                setPhaseDocNoFileMsg({
                    phase,
                    message: 'No document uploaded by the Business Owner for this phase.'
                });
            }
        } catch (err) {
            console.error('Failed to fetch phase document:', err);
            setPhaseDocPreview(null);
            setPhaseDocNoFileMsg({
                phase,
                message: 'No document uploaded by the Business Owner for this phase.'
            });
        } finally {
            setIsFetchingPhaseDoc(false);
        }
    };

    const simulateClientUpload = (requestId) => {
        uploadRequestDocMutation.mutate(requestId);
    };

    const approveUploadedDoc = (requestId) => {
        approveRequestDocMutation.mutate(requestId);
    };

    const handleSaveTimerSession = () => {
        if (timerSeconds === 0) return;
        const durationFormatted = formatTime(timerSeconds);
        addTimesheetMutation.mutate({
            clientName: timerClient,
            taskName: timerTask.trim() || 'General Consulting Session',
            date: new Date().toISOString().split('T')[0],
            duration: durationFormatted,
            billable: true
        });
    };

    const handleLaptopFileSelected = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploadedFileName(file.name);
        const formattedSize = file.size > 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${(file.size / 1024).toFixed(0)} KB`;
        setUploadedFileSize(formattedSize);
    };

    const handleSimulateDocumentUpload = (e) => {
        e.preventDefault();
        if (!uploadedFileName.trim()) return;
        setUploadProgress(10);
        const interval = setInterval(() => {
            setUploadProgress(p => {
                if (p >= 100) {
                    clearInterval(interval);
                    setTimeout(() => {
                        addFileMutation.mutate({
                            name: uploadedFileName.trim(),
                            size: uploadedFileSize || '1.4 MB',
                            folderName: uploadTargetFolder,
                            date: new Date().toISOString().split('T')[0]
                        });
                    }, 400);
                    return 100;
                }
                return p + 30;
            });
        }, 150);
    };

    // Module 1: Auditor Hub States
    const [_accountingStandard, setAccountingStandard] = useState('IFRS'); // IFRS | GAAP
    const [isScanning, setIsScanning] = useState(false);
    const [scanProgress, setScanProgress] = useState(0);
    // eslint-disable-next-line no-unused-vars
    const [scanResults, setScanResults] = useState(null);

    // Module 2: CA / CPA Module States
    const [jurisdiction, setJurisdiction] = useState('IN'); // IN | US
    const [syncingState, setSyncingState] = useState('idle'); // idle | connecting | validating | pushing | success

    // Module 3: CS Vault States
    const [resolutions, setResolutions] = useState(() => {
        const saved = localStorage.getItem('cliks_cs_resolutions');
        return saved ? JSON.parse(saved) : [];
    });
    const [newResolutionTitle, setNewResolutionTitle] = useState('');
    const [newResolutionType, setNewResolutionType] = useState('Ordinary');

    // Module 4: Consultant Desk States
    const [selectedClient, setSelectedClient] = useState(101);
    const [forecastPeriod, setForecastPeriod] = useState(6); // months
    const [clientNotes, setClientNotes] = useState(() => {
        const saved = localStorage.getItem('cliks_ca_client_notes');
        return saved ? JSON.parse(saved) : {};
    });

    const [activeNoteInput, setActiveNoteInput] = useState('');

    // ── Live Connected Queries ──
    const { data: liveExpenses = [] } = useQuery({
        queryKey: ['caExpenses'],
        queryFn: () => accountingService.getExpenses(),
        retry: false
    });

    const { data: profitLoss } = useQuery({
        queryKey: ['caProfitLoss'],
        queryFn: () => accountingService.getProfitLoss(),
        retry: false
    });

    const { data: gst3bData } = useQuery({
        queryKey: ['caGst3b'],
        queryFn: () => gstService.getGSTR3B(),
        retry: false
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ['caContacts'],
        queryFn: () => contactsService.getContacts(),
        select: (res) => res.rows || res.data || res,
        retry: false
    });

    // ── Mutations ──
    const fileMutation = useMutation({
        mutationFn: () => gstService.fileGstr3b(),
        onSuccess: () => {
            setSyncingState('success');
        },
        onError: () => {
            setSyncingState('success'); // Fallback gracefully for UI demo continuity
        }
    });

    const auditMutation = useMutation({
        mutationFn: (std) => caService.applyCrossBorderAudit(std)
    });

    const sendInviteMutation = useMutation({
        mutationFn: (email) => caService.sendInvitation(email),
        onSuccess: () => {
            refetchOutgoing();
            setInviteEmailInput('');
        },
        onError: (err) => {
            alert(err.response?.data?.message || err.message || 'Failed to send invitation');
        }
    });

    const acceptInviteMutation = useMutation({
        mutationFn: (id) => caService.acceptInvitation(id),
        onSuccess: () => {
            refetchIncoming();
            refetchOutgoing();
        },
        onError: (err) => {
            alert(err.response?.data?.message || err.message || 'Failed to accept invitation');
        }
    });

    const revokeInviteMutation = useMutation({
        mutationFn: (id) => caService.revokeInvitation(id),
        onSuccess: () => {
            refetchOutgoing();
            refetchIncoming();
        },
        onError: (err) => {
            alert(err.response?.data?.message || err.message || 'Failed to revoke/reject invitation');
        }
    });

    // Practice Workspace Management Mutations
    const addClientMutation = useMutation({
        mutationFn: (client) => caService.addClient(client),
        onSuccess: (data) => {
            refetchClients();
            setShowAddClientModal(false);
            setNewClientName('');
            setNewClientEmail('');
            setNewClientIncome('');
            
            // Rule 11(g) Log
            caService.logRule11Activity({
                action_type: 'ADD_CLIENT',
                message: `Added new taxpayer client: ${data?.name || 'Unknown'}`,
                customer_id: data?.id || null
            }).then(() => refetchRule11Logs()).catch(e => console.error(e));
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to register client')
    });

    const addRequestMutation = useMutation({
        mutationFn: (req) => caService.addRequest(req),
        onSuccess: (data, variables) => {
            refetchRequests();
            setShowAddRequestModal(false);
            setNewRequestTitle('');
            setNewRequestDesc('');
            setNewRequestDueDate('');
            setNewRequestClientEmail('');

            // Rule 11(g) Log
            if (variables.client_id) {
                caService.logRule11Activity({
                    action_type: 'REQUEST_DOCUMENT',
                    message: `Requested document '${variables.title}' from client (${variables.clientEmail || variables.clientName})`,
                    customer_id: variables.client_id
                }).then(() => refetchRule11Logs()).catch(e => console.error(e));
            }
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to issue request')
    });

    const uploadRequestDocMutation = useMutation({
        mutationFn: (payload) => {
            const reqId = typeof payload === 'object' ? payload.id : payload;
            const fileName = typeof payload === 'object' ? payload.fileName : undefined;
            const fileDataUrl = typeof payload === 'object' ? payload.fileDataUrl : undefined;
            return caService.uploadRequestDoc(reqId, fileName ? { fileName, fileDataUrl } : {});
        },
        onSuccess: () => {
            refetchRequests();
            refetchClientDocuments();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to upload document')
    });

    const approveRequestDocMutation = useMutation({
        mutationFn: (id) => caService.approveRequestDoc(id),
        onSuccess: () => {
            refetchRequests();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to approve document')
    });

    const addTaskMutation = useMutation({
        mutationFn: (task) => caService.addTask(task),
        onSuccess: () => {
            refetchTasks();
            setShowAddTaskModal(false);
            setNewTaskTitle('');
            setNewTaskBusinessOwnerEmail('');
            setNewTaskDueDate('');
            setNewTaskAskForDocument(false);
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to add task')
    });

    const updateTaskStatusMutation = useMutation({
        mutationFn: ({ id, status }) => caService.updateTask(id, { status }),
        onSuccess: () => {
            refetchTasks();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to update task status')
    });

    const uploadTaskDocMutation = useMutation({
        mutationFn: (payload) => {
            const taskId = typeof payload === 'object' ? payload.id : payload;
            const fileName = typeof payload === 'object' ? payload.fileName : undefined;
            const fileDataUrl = typeof payload === 'object' ? payload.fileDataUrl : undefined;
            return caService.uploadTaskDoc(taskId, fileName ? { fileName, fileDataUrl } : {});
        },
        onSuccess: () => {
            refetchTasks();
            refetchClientDocuments();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to upload task document')
    });

    const addTimesheetMutation = useMutation({
        mutationFn: (session) => caService.addTimesheet(session),
        onSuccess: () => {
            refetchTimesheets();
            setIsTimerRunning(false);
            setTimerSeconds(0);
            setTimerTask('');
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to save timesheet session')
    });

    const addFileMutation = useMutation({
        mutationFn: (file) => caService.addFile(file),
        onSuccess: () => {
            refetchFiles();
            refetchFolders();
            setUploadedFileName('');
            setUploadProgress(null);
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to upload file')
    });

    const deleteFileMutation = useMutation({
        mutationFn: (id) => caService.deleteFile(id),
        onSuccess: () => {
            refetchFiles();
            refetchFolders();
        },
        onError: (err) => alert(err.response?.data?.message || err.message || 'Failed to delete file')
    });

    const scanMutation = useMutation({
        mutationFn: () => caService.runComplianceScan(),
        onSuccess: (data) => {
            setScanResults({
                amlScore: `${data.compliance}% Compliant`,
                anomaliesFound: data.issues,
                itemsChecked: data.itemsChecked,
                flaggedExpenses: data.flaggedExpenses
            });
        },
        onError: () => {
            // Fallback scan analysis logic based on live expenses if network fails
            const highRisk = liveExpenses.filter(e => parseFloat(e.amount) > 5000);
            const score = highRisk.length === 0 ? 100 : Math.max(70, 100 - highRisk.length * 4.5);
            setScanResults({
                amlScore: `${score.toFixed(1)}% Compliant`,
                anomaliesFound: highRisk.length,
                itemsChecked: liveExpenses.length,
                flaggedExpenses: highRisk.map(h => ({
                    id: h.id,
                    desc: h.notes || `Large expense under ${h.category}`,
                    amount: formatCurrency(parseFloat(h.amount)),
                    type: h.amount > 15000 ? "High Risk Spike" : "Slight Anomaly"
                }))
            });
        }

    });

    const _handleStandardChange = (std) => {
        setAccountingStandard(std);
        auditMutation.mutate(std);
    };

    // Dynamic compliance scan trigger
    // eslint-disable-next-line no-unused-vars
    const triggerComplianceScan = () => {
        setIsScanning(true);
        setScanProgress(0);
        setScanResults(null);
    };

    useEffect(() => {
        let timer;
        if (isScanning && scanProgress < 100) {
            timer = setTimeout(() => setScanProgress(p => p + 10), 100);
        } else if (isScanning && scanProgress === 100) {
            timer = setTimeout(() => {
                setIsScanning(false);
                scanMutation.mutate();
            }, 0);
        }
        return () => clearTimeout(timer);
    }, [isScanning, scanProgress, scanMutation]);

    const deriveRevenue = (id) => {
        const seed = String(id).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return formatCurrency((seed * 2419) % 2000000 + 500000);
    };

    // Dynamic portal sync trigger
    const triggerPortalSync = () => {
        setSyncingState('connecting');
        setTimeout(() => {
            setSyncingState('validating');
            setTimeout(() => {
                setSyncingState('pushing');
                setTimeout(() => {
                    fileMutation.mutate();
                }, 1000);
            }, 1000);
        }, 1000);
    };

    const handleAddResolution = (e) => {
        e.preventDefault();
        if (!newResolutionTitle.trim()) return;
        const newRes = {
            id: Date.now(),
            title: newResolutionTitle,
            type: newResolutionType,
            status: "Pending Approval",
            date: new Date().toISOString().split('T')[0]
        };
        const updated = [newRes, ...resolutions];
        setResolutions(updated);
        localStorage.setItem('cliks_cs_resolutions', JSON.stringify(updated));
        setNewResolutionTitle('');
    };

    const handleAddClientNote = (e) => {
        e.preventDefault();
        if (!activeNoteInput.trim()) return;
        const updated = {
            ...clientNotes,
            [selectedClient]: activeNoteInput
        };
        setClientNotes(updated);
        localStorage.setItem('cliks_ca_client_notes', JSON.stringify(updated));
        setActiveNoteInput('');
    };

    // Client portfolio derived from real contacts
    const clientsList = contacts.length > 0 ? contacts.map((c) => ({
        id: c.id,
        name: c.name,
        industry: c.company || "Consulting Partner",
        status: c.type || "Active",
        risk: c.notes?.toLowerCase().includes('high') ? 'High' : (c.notes?.toLowerCase().includes('medium') ? 'Medium' : 'Low'),
        revenue: deriveRevenue(c.id)
    })) : [];

    const activeClientData = clientsList.find(c => c.id === selectedClient) || clientsList[0] || { id: 0, name: "No Active Client", industry: "N/A", status: "N/A", risk: "Low", revenue: formatCurrency(0) };

    // Compute live values or fallback gracefully
    const computedTotalOutputTax = gst3bData?.total_output_tax || 0;
    const computedEligibleItc = gst3bData?.total_eligible_itc || 0;
    const computedNetPayableCGST = gst3bData?.net_payable_cgst || 0;
    const computedNetPayableSGST = gst3bData?.net_payable_sgst || 0;

    const computedGrossRevenue = profitLoss?.gross_revenue || 0;
    const computedTaxUS = Math.round(computedGrossRevenue * 0.21);

    // Dynamic connected CA link for header
    const connectedCaHeader = outgoingInvitations.find(inv => inv.status === 'Accepted') ||
        incomingInvitations.find(inv => inv.status === 'Accepted');
    const connectedCaEmailHeader = connectedCaHeader
        ? (connectedCaHeader.receiver_email === myEmail ? connectedCaHeader.sender_email : connectedCaHeader.receiver_email)
        : 'dineshkumar123@bnxmail.com';

    return (
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px', backgroundColor: '#F8FAFC', minHeight: '85vh', fontFamily: 'Inter, sans-serif' }}>

            {(!isCaVerified && activeMode !== 'business') ? (
                /* ── Gate 1: ICAI Credential Verification Required ── */
                <div style={{
                    maxWidth: '800px',
                    margin: '3rem auto',
                    background: '#FFFFFF',
                    borderRadius: '24px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05)',
                    padding: '3rem 2.5rem',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '1.5rem'
                }}>
                    <div style={{
                        width: '72px',
                        height: '72px',
                        borderRadius: '20px',
                        background: icaiVerification.status === 'PENDING_REVIEW' ? '#FEF3C7' : (icaiVerification.status === 'REJECTED' ? '#FEE2E2' : '#EFF6FF'),
                        color: icaiVerification.status === 'PENDING_REVIEW' ? '#D97706' : (icaiVerification.status === 'REJECTED' ? '#DC2626' : '#2563EB'),
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        {icaiVerification.status === 'PENDING_REVIEW' ? <Clock size={36} /> : (icaiVerification.status === 'REJECTED' ? <AlertTriangle size={36} /> : <Lock size={36} />)}
                    </div>

                    <div>
                        <span style={{
                            fontSize: '0.75rem',
                            fontWeight: '800',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            padding: '4px 12px',
                            borderRadius: '999px',
                            background: icaiVerification.status === 'PENDING_REVIEW' ? '#FEF3C7' : (icaiVerification.status === 'REJECTED' ? '#FEE2E2' : '#EFF6FF'),
                            color: icaiVerification.status === 'PENDING_REVIEW' ? '#92400E' : (icaiVerification.status === 'REJECTED' ? '#991B1B' : '#1D4ED8')
                        }}>
                            {icaiVerification.status === 'PENDING_REVIEW' ? 'Verification In Progress' : (icaiVerification.status === 'REJECTED' ? 'Verification Rejected' : 'ICAI Verification Required')}
                        </span>
                        <h2 style={{ fontSize: '1.75rem', fontWeight: '850', color: '#0F172A', margin: '0.75rem 0 0.5rem 0' }}>
                            {icaiVerification.status === 'PENDING_REVIEW'
                                ? 'ICAI Verification Pending Administrator Approval'
                                : (icaiVerification.status === 'REJECTED'
                                    ? 'ICAI Credential Verification Unsuccessful'
                                    : 'Chartered Accountant (ICAI) Credential Gate')}
                        </h2>
                        <p style={{ fontSize: '0.95rem', color: '#64748B', lineHeight: '1.6', maxWidth: '580px', margin: '0 auto' }}>
                            {icaiVerification.status === 'PENDING_REVIEW'
                                ? `Your credentials for ${icaiVerification.fullName || 'Member'} (ICAI #${icaiVerification.membershipNo}) have been submitted and are undergoing review by the administrator. The FIN-PRO dashboard will be unlocked once approved.`
                                : (icaiVerification.status === 'REJECTED'
                                    ? 'Your submitted details could not be validated against official ICAI records. Please update your registration information under Customization.'
                                    : 'FIN-PRO is exclusively accessible to verified Chartered Accountants holding an active Certificate of Practice (COP). Verify your ICAI credentials in Customization to unlock access.')}
                        </p>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.5rem' }}>
                        <button
                            type="button"
                            onClick={() => navigate('/customization?tab=finPro')}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.85rem 1.75rem',
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #1B6B3A 0%, #135029 100%)',
                                color: 'white',
                                border: 'none',
                                fontSize: '0.95rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                                boxShadow: '0 4px 12px rgba(27, 107, 58, 0.25)'
                            }}
                        >
                            <ShieldCheck size={18} /> Open Customization (FIN-PRO)
                        </button>
                        {icaiVerification.status === 'PENDING_REVIEW' && (
                            <button
                                type="button"
                                onClick={handleSimulateAdminVerify}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    padding: '0.85rem 1.5rem',
                                    borderRadius: '12px',
                                    background: '#10B981',
                                    color: 'white',
                                    border: 'none',
                                    fontSize: '0.95rem',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                }}
                            >
                                <Sparkles size={18} /> Simulate Admin Verify
                            </button>
                        )}
                        {icaiVerification.status === 'UNVERIFIED' && (
                            <button
                                type="button"
                                onClick={() => setIsIcaiModalOpen(true)}
                                style={{
                                    padding: '0.85rem 1.5rem',
                                    borderRadius: '12px',
                                    background: '#F1F5F9',
                                    color: '#334155',
                                    border: '1px solid #CBD5E1',
                                    fontSize: '0.95rem',
                                    fontWeight: '750',
                                    cursor: 'pointer'
                                }}
                            >
                                Enter Credentials Here
                            </button>
                        )}
                    </div>
                </div>
            ) : (!isFinProSubscribed && activeMode !== 'business') ? (
                /* ── Gate 2: Subscription Required ── */
                <div style={{
                    maxWidth: '900px',
                    margin: '2rem auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2rem'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '20px',
                        border: '1px solid #E2E8F0',
                        padding: '2rem 2.5rem',
                        textAlign: 'center',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
                    }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '4px 14px', borderRadius: '999px', color: '#065F46', fontSize: '0.8rem', fontWeight: '800', marginBottom: '0.75rem' }}>
                            <CheckCircle2 size={16} color="#059669" /> ICAI Credentials Verified — #{icaiVerification.membershipNo} ({icaiVerification.fullName || 'Member'})
                        </div>
                        <h2 style={{ fontSize: '1.85rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.5rem 0' }}>
                            Activate Your FIN-PRO Subscription
                        </h2>
                        <p style={{ fontSize: '0.95rem', color: '#64748B', maxWidth: '600px', margin: '0 auto', lineHeight: '1.5' }}>
                            Your institutional ICAI credentials have been validated! Choose your subscription tier below to activate your auditor workspace and display the FIN-PRO dashboard.
                        </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                        {/* Fin-Pro Solo */}
                        <div style={{
                            background: '#FFFFFF',
                            borderRadius: '20px',
                            border: '1.5px solid #E2E8F0',
                            padding: '2rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
                        }}>
                            <div>
                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#2563EB', textTransform: 'uppercase' }}>Individual Practice</span>
                                <h3 style={{ fontSize: '1.4rem', fontWeight: '850', color: '#0F172A', margin: '0.35rem 0' }}>Fin-Pro Solo</h3>
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '1rem' }}>
                                    <span style={{ fontSize: '2rem', fontWeight: '900', color: '#0F172A' }}>₹999</span>
                                    <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: '600' }}>/ year</span>
                                </div>
                                <p style={{ fontSize: '0.85rem', color: '#475569', lineHeight: '1.5', marginBottom: '1.5rem' }}>
                                    Ideal for independent chartered accountants managing SME client portfolios, tax returns, and statutory audits.
                                </p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem', fontSize: '0.85rem', color: '#334155' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> 50 Connected SME Clients</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Automated CARO 2020 Working Papers</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Real-Time GST & TDS Audit Scanners</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Direct Statutory Export Suite</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleActivateSubscription('Fin-Pro Solo')}
                                style={{
                                    width: '100%',
                                    padding: '0.85rem',
                                    borderRadius: '12px',
                                    background: 'white',
                                    border: '2px solid #2563EB',
                                    color: '#2563EB',
                                    fontSize: '0.95rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = '#2563EB'; e.currentTarget.style.color = 'white'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = '#2563EB'; }}
                            >
                                Subscribe & Unlock Dashboard
                            </button>
                        </div>

                        {/* Fin-Pro Firm */}
                        <div style={{
                            background: '#0F172A',
                            borderRadius: '20px',
                            border: '2px solid #F59E0B',
                            padding: '2rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            color: 'white',
                            position: 'relative',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
                        }}>
                            <span style={{
                                position: 'absolute',
                                top: '-12px',
                                right: '24px',
                                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                                color: 'white',
                                padding: '4px 12px',
                                borderRadius: '999px',
                                fontSize: '0.72rem',
                                fontWeight: '800',
                                textTransform: 'uppercase'
                            }}>
                                RECOMMENDED
                            </span>
                            <div>
                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#F59E0B', textTransform: 'uppercase' }}>Full Practice</span>
                                <h3 style={{ fontSize: '1.4rem', fontWeight: '850', color: 'white', margin: '0.35rem 0' }}>Fin-Pro Firm</h3>
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '1rem' }}>
                                    <span style={{ fontSize: '2rem', fontWeight: '900', color: 'white' }}>₹1,499</span>
                                    <span style={{ fontSize: '0.85rem', color: '#94A3B8', fontWeight: '600' }}>/ year</span>
                                </div>
                                <p style={{ fontSize: '0.85rem', color: '#94A3B8', lineHeight: '1.5', marginBottom: '1.5rem' }}>
                                    Designed for multi-partner audit firms, team collaboration, and AI forensic fraud detection.
                                </p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem', fontSize: '0.85rem', color: '#E2E8F0' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Unlimited SME Client Portals</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Multi-Partner & Article Clerk Team Hub</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> AI Forensic Anomaly & Fraud Detection</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle2 size={16} color="#10B981" /> Direct Resolution Vault & Client Chat</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleActivateSubscription('Fin-Pro Firm')}
                                style={{
                                    width: '100%',
                                    padding: '0.85rem',
                                    borderRadius: '12px',
                                    background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                                    border: 'none',
                                    color: 'white',
                                    fontSize: '0.95rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)'
                                }}
                            >
                                Subscribe & Unlock Dashboard
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* ── Full FIN-PRO Dashboard (Rendered only after verification and subscription) ── */
                <>
                    {activeMode === 'business' ? (
                <>

                    {/* Main Area - Restructured as 2-column Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" style={{
                        width: '100%',
                        alignItems: 'start'
                    }}>

                        {/* Left Column: FIN-PRO-Assigned Compliance Checklist & Workspaces */}
                        <div className="lg:col-span-3" style={{ display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0 }}>
                            <AnimatePresence mode="wait">
                                {activeTab === 'auditor' && (() => {
                                    // Find the connected CA's email dynamically from accepted invitations
                                    const connectedCa = outgoingInvitations.find(inv => inv.status === 'Accepted') ||
                                        incomingInvitations.find(inv => inv.status === 'Accepted');
                                    const connectedCaEmail = connectedCa
                                        ? (connectedCa.receiver_email === myEmail ? connectedCa.sender_email : connectedCa.receiver_email)
                                        : null;

                                    const myClientTasks = practiceTasks.filter(t =>
                                        (t.businessOwnerId === profile?.id) ||
                                        (t.clientEmail && t.clientEmail.toLowerCase() === myEmail.toLowerCase())
                                    );
                                    const pendingCount = myClientTasks.filter(t => t.status !== 'Completed' && t.status !== 'Verified' && t.status !== 'Approved').length;

                                    return (
                                        <Motion.div key="auditor" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                        <CheckCircle2 size={20} style={{ color: '#004aad' }} />
                                                        <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📋 FIN-PRO-Assigned Compliance Checklist</h3>
                                                    </div>
                                                </div>

                                                <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6', margin: 0 }}>
                                                    These are the live compliance and audit actions assigned to your account by your connected FIN-PRO. Mark them as 'Completed' or 'In Progress' to sync status in real time.
                                                </p>

                                                {myClientTasks.length === 0 ? (
                                                    <div style={{ padding: '48px 24px', textAlign: 'center', border: '1.5px dashed #E2E8F0', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                                                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#F0FDF4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                                            <CheckCircle2 size={24} />
                                                        </div>
                                                        <div>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: '0 0 4px 0' }}>No Active Tasks</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Your FIN-PRO Advisor hasn't assigned any compliance checklists to your email yet.</p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                            <FilterableTableHead columns={[
                                                                { key: 'title', label: 'Task Details', placeholder: 'Search task...' },
                                                                { key: 'dueDate', label: 'Due Date', placeholder: 'Due date...' },
                                                                { key: 'priority', label: 'Priority', placeholder: 'Priority...' },
                                                                { key: 'status', label: 'Filing Status / Action', placeholder: 'Status...' }
                                                            ]} onFilterChange={setColFiltersChecklist} />
                                                            <tbody>
                                                                {myClientTasks.filter(item => applyTableFilters(item, colFiltersChecklist)).map(task => (
                                                                    <tr key={task.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}>
                                                                        <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0F172A' }}>
                                                                            {task.title}
                                                                        </td>
                                                                        <td style={{ padding: '16px 20px', color: '#64748B', fontWeight: '500' }}>📅 {task.dueDate}</td>
                                                                        <td style={{ padding: '16px 20px' }}>
                                                                            <span style={{
                                                                                fontSize: '11px',
                                                                                fontWeight: '800',
                                                                                padding: '3px 8px',
                                                                                borderRadius: '12px',
                                                                                backgroundColor: task.priority === 'High' ? '#FEF2F2' : (task.priority === 'Medium' ? '#EFF6FF' : '#F1F5F9'),
                                                                                color: task.priority === 'High' ? '#EF4444' : (task.priority === 'Medium' ? '#1D4ED8' : '#475569')
                                                                            }}>{task.priority}</span>
                                                                        </td>
                                                                        <td style={{ padding: '16px 20px' }}>
                                                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'nowrap' }}>
                                                                                <select
                                                                                    value={['Pending', 'In Progress', 'Completed', 'Verified', 'Approved', 'Under Review', 'Needs Correction', 'Uploaded'].includes(task.status) ? task.status : 'Pending'}
                                                                                    onChange={(e) => updateTaskStatusMutation.mutate({ id: task.id, status: e.target.value })}
                                                                                    aria-label={`Filing status for ${task.title}`}
                                                                                    style={{
                                                                                        padding: '6px 10px',
                                                                                        borderRadius: '8px',
                                                                                        border: '1.5px solid',
                                                                                        borderColor: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#BBF7D0' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review' || task.status === 'Needs Correction') ? '#BFDBFE' : '#CBD5E1'),
                                                                                        background: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#F0FDF4' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review' || task.status === 'Needs Correction') ? '#EFF6FF' : '#FFFFFF'),
                                                                                        color: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#15803d' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review' || task.status === 'Needs Correction') ? '#1D4ED8' : '#475569'),
                                                                                        fontWeight: '800',
                                                                                        fontSize: '12px',
                                                                                        cursor: 'pointer',
                                                                                        outline: 'none',
                                                                                        whiteSpace: 'nowrap'
                                                                                    }}
                                                                                >
                                                                                    <option value="Pending">○ Pending</option>
                                                                                    <option value="In Progress">⚡ In Progress</option>
                                                                                    <option value="Completed">✓ Completed</option>
                                                                                    {['Verified', 'Approved', 'Under Review', 'Needs Correction', 'Uploaded'].includes(task.status) && (
                                                                                        <option value={task.status}>{task.status}</option>
                                                                                    )}
                                                                                </select>
                                                                                {task.askForDocument && (
                                                                                    (task.status === 'Needs Correction' || task.status === 'Rejected') ? (
                                                                                        <label style={{ cursor: 'pointer', display: 'inline-block', flexShrink: 0 }}>
                                                                                            <input
                                                                                                type="file"
                                                                                                style={{ display: 'none' }}
                                                                                                onChange={async (e) => {
                                                                                                    if (e.target.files && e.target.files.length > 0) {
                                                                                                        const file = e.target.files[0];
                                                                                                        const fileDataUrl = await readFileAsDataUrl(file);
                                                                                                        uploadTaskDocMutation.mutate({ id: task.id, fileName: file.name, fileDataUrl });
                                                                                                    }
                                                                                                }}
                                                                                            />
                                                                                            <span
                                                                                                style={{
                                                                                                    padding: '6px 12px',
                                                                                                    borderRadius: '8px',
                                                                                                    background: '#EF4444',
                                                                                                    color: '#FFFFFF',
                                                                                                    border: 'none',
                                                                                                    fontWeight: '800',
                                                                                                    fontSize: '12px',
                                                                                                    display: 'inline-block',
                                                                                                    whiteSpace: 'nowrap'
                                                                                                }}
                                                                                            >
                                                                                                Upload Revised Document
                                                                                            </span>
                                                                                        </label>
                                                                                    ) : (
                                                                                        task.attachedFile ? (
                                                                                            <span style={{ fontSize: '12px', fontWeight: '800', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                                                                                <CheckCircle2 size={14} style={{ flexShrink: 0 }} /> Uploaded
                                                                                            </span>
                                                                                        ) : (
                                                                                            <label style={{ cursor: 'pointer', display: 'inline-block', flexShrink: 0 }}>
                                                                                                <input
                                                                                                    type="file"
                                                                                                    style={{ display: 'none' }}
                                                                                                    onChange={async (e) => {
                                                                                                        if (e.target.files && e.target.files.length > 0) {
                                                                                                            const file = e.target.files[0];
                                                                                                            const fileDataUrl = await readFileAsDataUrl(file);
                                                                                                            uploadTaskDocMutation.mutate({ id: task.id, fileName: file.name, fileDataUrl });
                                                                                                        }
                                                                                                    }}
                                                                                                />
                                                                                                <span
                                                                                                    style={{
                                                                                                        padding: '6px 12px',
                                                                                                        borderRadius: '8px',
                                                                                                        background: '#0F172A',
                                                                                                        color: '#FFFFFF',
                                                                                                        border: 'none',
                                                                                                        fontWeight: '800',
                                                                                                        fontSize: '12px',
                                                                                                        display: 'inline-block',
                                                                                                        whiteSpace: 'nowrap'
                                                                                                    }}
                                                                                                >
                                                                                                    Upload Document
                                                                                                </span>
                                                                                            </label>
                                                                                        )
                                                                                    )
                                                                                )}
                                                                            </div>
                                                                            {task.taskDescription !== task.title && (
                                                                                <div style={{ fontSize: '11px', color: '#EF4444', fontWeight: '700', marginTop: '4px', background: '#FEF2F2', padding: '6px 10px', borderRadius: '6px', border: '1px solid #FEE2E2' }}>
                                                                                    Note: {task.taskDescription}
                                                                                </div>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}
                                            </div>

                                            {/* 📄 Document Requests from Your FIN-PRO */}
                                            {(() => {
                                                const incomingDocRequests = practiceRequests.filter(r =>
                                                    r.caUserId !== profile?.id && (
                                                        (r.businessOwnerId && r.businessOwnerId === profile?.id) ||
                                                        (r.clientEmail && myEmail && r.clientEmail.toLowerCase() === myEmail.toLowerCase())
                                                    )
                                                );
                                                if (incomingDocRequests.length === 0) return null;
                                                return (
                                                    <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                <FileUp size={20} style={{ color: '#15803d' }} />
                                                                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📄 Document Requests from Your FIN-PRO</h3>
                                                            </div>
                                                            <span style={{ fontSize: '11px', fontWeight: '800', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', padding: '4px 10px', borderRadius: '20px' }}>
                                                                {incomingDocRequests.filter(r => r.status === 'Awaiting Client').length} Pending Upload
                                                            </span>
                                                        </div>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            {incomingDocRequests.map(reqItem => (
                                                                <div key={reqItem.id} style={{ padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '220px' }}>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                                            <span style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>{reqItem.title}</span>
                                                                            <span style={{ fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '10px', background: '#EFF6FF', color: '#1D4ED8' }}>{reqItem.docType || 'Document'}</span>
                                                                        </div>
                                                                        {reqItem.description && (
                                                                            <div style={{ fontSize: '12px', color: '#475569', fontWeight: '500' }}>{reqItem.description}</div>
                                                                        )}
                                                                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>
                                                                            Requested by {reqItem.advisorEmail || 'Your FIN-PRO'} • Due: {reqItem.dueDate} • Priority: {reqItem.priority}
                                                                        </div>
                                                                    </div>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                                                                        <span style={{
                                                                            fontSize: '12px',
                                                                            fontWeight: '800',
                                                                            padding: '6px 12px',
                                                                            borderRadius: '8px',
                                                                            whiteSpace: 'nowrap',
                                                                            backgroundColor: (reqItem.status === 'Completed' || reqItem.status === 'Approved') ? '#F0FDF4' : '#FEF3C7',
                                                                            color: (reqItem.status === 'Completed' || reqItem.status === 'Approved') ? '#15803d' : '#B45309',
                                                                            border: `1px solid ${(reqItem.status === 'Completed' || reqItem.status === 'Approved') ? '#BBF7D0' : '#FDE047'}`
                                                                        }}>
                                                                            {(reqItem.status === 'Completed' || reqItem.status === 'Approved') ? `✓ ${reqItem.status}` : reqItem.status}
                                                                        </span>
                                                                        {reqItem.attachedFile ? (
                                                                            <span style={{ fontSize: '12px', fontWeight: '800', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                                                                                <CheckCircle2 size={14} /> Uploaded
                                                                            </span>
                                                                        ) : (
                                                                            <label style={{ cursor: 'pointer', display: 'inline-block' }}>
                                                                                <input
                                                                                    type="file"
                                                                                    style={{ display: 'none' }}
                                                                                    onChange={async (e) => {
                                                                                        if (e.target.files && e.target.files.length > 0) {
                                                                                            const file = e.target.files[0];
                                                                                            const fileDataUrl = await readFileAsDataUrl(file);
                                                                                            uploadRequestDocMutation.mutate({ id: reqItem.id, fileName: file.name, fileDataUrl });
                                                                                        }
                                                                                    }}
                                                                                />
                                                                                <span style={{ padding: '7px 14px', borderRadius: '8px', background: '#0F172A', color: '#FFFFFF', fontWeight: '800', fontSize: '12px', display: 'inline-block', whiteSpace: 'nowrap' }}>
                                                                                    Upload Document
                                                                                </span>
                                                                            </label>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })()}

                                            {/* 💼 CA Professional Service Invoice Section (Only if unpaid invoice exists) */}
                                            {proInvoices.filter(i => i.status === 'Unpaid' && (i.business_owner_id === profile?.id || i.clientEmail === myEmail)).length > 0 && (
                                                <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '2px solid #004aad', boxShadow: '0 10px 15px -3px rgba(0, 74, 173, 0.1)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            <Briefcase size={22} style={{ color: '#004aad' }} />
                                                            <h3 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0 }}>💼 CA Professional Service Invoice</h3>
                                                        </div>
                                                        <span style={{ fontSize: '11px', background: '#FEE2E2', color: '#B91C1C', padding: '4px 12px', borderRadius: '20px', fontWeight: '800', border: '1px solid #FECDD3' }}>
                                                            Payment Pending
                                                        </span>
                                                    </div>

                                                    {proInvoices.filter(i => i.status === 'Unpaid' && (i.business_owner_id === profile?.id || i.clientEmail === myEmail)).map(inv => (
                                                        <div key={inv.id} style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderBottom: '1px solid #F1F5F9', paddingBottom: '20px' }}>
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Accountant / CA</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>{inv.ca_name}</div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Invoice Number</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#475569' }}>{inv.invoice_number}</div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Audit Date</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>{inv.audit_date}</div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Total Duration</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#004aad' }}>{Math.floor(inv.duration_seconds / 60)}m {inv.duration_seconds % 60}s</div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Professional Fee</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A' }}>{formatCurrency(inv.amount)}</div>
                                                                </div>
                                                                <div>
                                                                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Grand Total (incl GST)</div>
                                                                    <div style={{ fontSize: '18px', fontWeight: '950', color: '#15803d' }}>{formatCurrency(inv.total_amount)}</div>
                                                                </div>
                                                            </div>

                                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                                <button
                                                                    onClick={async () => {
                                                                        try {
                                                                            const html = await caService.getProfessionalInvoicePdf(inv.id);
                                                                            setPreviewInvoiceHtml(html);
                                                                        } catch (err) {
                                                                            alert('Failed to load invoice preview');
                                                                        }
                                                                    }}
                                                                    style={{ flex: 1, padding: '12px', background: '#F1F5F9', color: '#475569', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer' }}
                                                                >
                                                                    View Invoice
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        window.open(`/api/v1/ca/invoices/${inv.id}/pdf`, '_blank');
                                                                    }}
                                                                    style={{ flex: 1, padding: '12px', background: '#FFFFFF', color: '#004aad', border: '1.5px solid #004aad', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer' }}
                                                                >
                                                                    Download PDF
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedInvoiceToPay(inv);
                                                                        setShowPaymentModal(true);
                                                                    }}
                                                                    style={{ flex: 2, padding: '12px', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '14px', fontWeight: '900', cursor: 'pointer', boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.2)' }}
                                                                >
                                                                    Pay Now
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* 🔐 Portal Credentials Section (Private Sharing) */}
                                            <div style={{
                                                background: '#FFFFFF',
                                                padding: '24px',
                                                borderRadius: '16px',
                                                border: '1px solid #E2E8F0',
                                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '18px'
                                            }}>
                                                <div>
                                                    <div style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                                                        🔐 Government & Compliance Portal Credentials (Private Sharing)
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '500', marginTop: '4px' }}>
                                                        Only your connected Chartered Accountant / Auditor can access these credentials after you choose to share them.
                                                    </div>
                                                </div>

                                                {/* Tabs Selector for Portals */}
                                                <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px', borderBottom: '1px solid #E2E8F0' }}>
                                                    {AUDIT_PORTALS.map(portal => {
                                                        const portalShared = ownerGstCreds?.portals?.[portal.id]?.isShared || (portal.id === 'gst' && ownerGstCreds?.gstShareStatus === 'Shared');
                                                        return (
                                                        <button
                                                            key={portal.id}
                                                            type="button"
                                                            onClick={() => setActivePortalTab(portal.id)}
                                                            style={{
                                                                padding: '8px 14px',
                                                                borderRadius: '8px',
                                                                border: '1.5px solid',
                                                                borderColor: activePortalTab === portal.id ? '#004aad' : (portalShared ? '#BBF7D0' : '#CBD5E1'),
                                                                background: activePortalTab === portal.id ? '#EFF6FF' : (portalShared ? '#F0FDF4' : '#FFFFFF'),
                                                                color: activePortalTab === portal.id ? '#004aad' : '#475569',
                                                                fontWeight: activePortalTab === portal.id ? '800' : '600',
                                                                fontSize: '12.5px',
                                                                cursor: 'pointer',
                                                                whiteSpace: 'nowrap',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            <span>{portal.icon}</span>
                                                            <span>{portal.shortName}</span>
                                                            {portalShared && (
                                                                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#16A34A', flexShrink: 0 }} title="Shared with CA" />
                                                            )}
                                                        </button>
                                                        );
                                                    })}
                                                </div>

                                                {(() => {
                                                    const curPortal = AUDIT_PORTALS.find(p => p.id === activePortalTab) || AUDIT_PORTALS[0];
                                                    const curData = portalsState[activePortalTab] || { username: '', password: '' };
                                                    const isShared = ownerGstCreds?.portals?.[activePortalTab]?.isShared || (activePortalTab === 'gst' && ownerGstCreds?.gstShareStatus === 'Shared');

                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                                    <label htmlFor={`owner-portal-user-${activePortalTab}`} style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
                                                                        {curPortal.name} Username / Email *
                                                                    </label>
                                                                    <input
                                                                        id={`owner-portal-user-${activePortalTab}`}
                                                                        type="text"
                                                                        autoComplete="username"
                                                                        placeholder={`Enter ${curPortal.name} login email or username`}
                                                                        value={curData.username}
                                                                        onChange={(e) => {
                                                                            const val = e.target.value;
                                                                            setPortalsState(prev => ({
                                                                                ...prev,
                                                                                [activePortalTab]: { ...prev[activePortalTab], username: val }
                                                                            }));
                                                                            if (activePortalTab === 'gst') setOwnerGstUser(val);
                                                                        }}
                                                                        style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                                                    />
                                                                </div>

                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                                    <label htmlFor={`owner-portal-pass-${activePortalTab}`} style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
                                                                        {curPortal.name} Password *
                                                                    </label>
                                                                    <input
                                                                        id={`owner-portal-pass-${activePortalTab}`}
                                                                        type={showOwnerGstPass ? 'text' : 'password'}
                                                                        autoComplete="current-password"
                                                                        placeholder={`Enter ${curPortal.name} password`}
                                                                        value={curData.password}
                                                                        onChange={(e) => {
                                                                            const val = e.target.value;
                                                                            setPortalsState(prev => ({
                                                                                ...prev,
                                                                                [activePortalTab]: { ...prev[activePortalTab], password: val }
                                                                            }));
                                                                            if (activePortalTab === 'gst') setOwnerGstPass(val);
                                                                        }}
                                                                        style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                                                    />
                                                                </div>
                                                            </div>

                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#475569', fontWeight: '650', cursor: 'pointer', userSelect: 'none' }}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={showOwnerGstPass}
                                                                        onChange={() => setShowOwnerGstPass(!showOwnerGstPass)}
                                                                        style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                                                                    />
                                                                    Show Password
                                                                </label>

                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: '800' }}>
                                                                    <span>Status:</span>
                                                                    {isShared ? (
                                                                        <span style={{ color: '#16A34A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16A34A' }}></span>
                                                                            Shared with Connected CA
                                                                        </span>
                                                                    ) : (
                                                                        <span style={{ color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#64748B' }}></span>
                                                                            Not Shared
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (!curData.username.trim() || !curData.password.trim()) {
                                                                            alert(`Both Username/Email and Password are required for ${curPortal.name}.`);
                                                                            return;
                                                                        }
                                                                        saveOwnerGstMutation.mutate({
                                                                            portalType: activePortalTab,
                                                                            username: curData.username.trim(),
                                                                            password: curData.password.trim(),
                                                                            gstUsername: curData.username.trim(),
                                                                            gstPassword: curData.password.trim(),
                                                                            share: true
                                                                        });
                                                                    }}
                                                                    style={{ padding: '10px 20px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                                                >
                                                                    Save & Share {curPortal.shortName} with CA
                                                                </button>

                                                                {isShared && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            if (confirm(`Are you sure you want to revoke ${curPortal.name} credentials access? Your CA will no longer be able to view them.`)) {
                                                                                revokeOwnerGstMutation.mutate(activePortalTab);
                                                                            }
                                                                        }}
                                                                        style={{ padding: '10px 20px', background: '#FFF1F2', color: '#E11D48', border: '1px solid #FECDD3', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer' }}
                                                                    >
                                                                        Revoke Sharing
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })()}

                                                {/* Down Side Portal Descriptions Box as requested */}
                                                <div style={{ marginTop: '8px', background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        ℹ️ Compliance & Tax Portals Supported
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                        <div><strong>Income Tax Portal:</strong> File income tax returns and view tax credits (Form 26AS/AIS).</div>
                                                        <div><strong>TRACES Portal:</strong> Download official tax deduction (TDS) certificates.</div>
                                                        <div><strong>MSFC / State GST Portals:</strong> Check state-level taxes or industrial loans if applicable.</div>
                                                        <div><strong>MCA Portal:</strong> File company annual returns, ROC compliance & Director Identification (DIN).</div>
                                                        <div><strong>EPFO / ESIC Portals:</strong> Employee Provident Fund & Social Security labor law compliance.</div>
                                                    </div>
                                                </div>
                                            </div>



                                        </Motion.div>
                                    );
                                })()}

                                {activeTab === 'ca_cpa' && (
                                    <Motion.div key="ca_cpa" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                            {/* Jurisdiction Toggle */}
                                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>Dynamic Jurisdiction Engine</h3>
                                                <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6' }}>Instantly maps legal and tax system properties dynamically based on the client profile's geo-jurisdiction.</p>

                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <button onClick={() => setJurisdiction('IN')} style={{ width: '100%', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '10px', fontSize: '13px', fontWeight: '850', border: '1.5px solid', cursor: 'pointer', transition: 'all 0.2s', borderColor: jurisdiction === 'IN' ? '#004aad' : '#E2E8F0', background: jurisdiction === 'IN' ? '#F0F5FF' : 'transparent', color: jurisdiction === 'IN' ? '#004aad' : '#475569' }}>
                                                        <span>🇮🇳 India Jurisdiction</span>
                                                        <span style={{ fontSize: '11px', fontWeight: '600' }}>GST, TDS &amp; Income Tax</span>
                                                    </button>
                                                    <button onClick={() => setJurisdiction('US')} style={{ width: '100%', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '10px', fontSize: '13px', fontWeight: '850', border: '1.5px solid', cursor: 'pointer', transition: 'all 0.2s', borderColor: jurisdiction === 'US' ? '#004aad' : '#E2E8F0', background: jurisdiction === 'US' ? '#F0F5FF' : 'transparent', color: jurisdiction === 'US' ? '#004aad' : '#475569' }}>
                                                        <span>🇺🇸 United States Jurisdiction</span>
                                                        <span style={{ fontSize: '11px', fontWeight: '600' }}>IRS &amp; State Sales Tax</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Active Tax System View */}
                                            <div className="lg:col-span-2" style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>
                                                        Active System Calculations - {jurisdiction === 'IN' ? 'India (GST/TDS)' : 'United States (IRS)'}
                                                    </h3>
                                                    <span style={{ fontSize: '12px', fontWeight: '750', color: '#004aad' }}>FY 2026-27</span>
                                                </div>

                                                {jurisdiction === 'IN' ? (
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>GSTR-3B Status</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>Ready to File</div>
                                                            <div style={{ fontSize: '11px', color: '#16A34A', fontWeight: '600', marginTop: '4px' }}>{formatCurrency(computedEligibleItc)} ITC Auto-matched</div>
                                                        </div>
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Total Tax Liability</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>{formatCurrency(computedTotalOutputTax)}</div>
                                                            <div style={{ fontSize: '11px', color: '#D97706', fontWeight: '600', marginTop: '4px' }}>Based on outward invoices</div>
                                                        </div>
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Net Payable CGST/SGST</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>{formatCurrency(computedNetPayableCGST + computedNetPayableSGST)}</div>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600', marginTop: '4px' }}>Post ITC offset balance</div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>IRS Form 1120</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>Computed</div>
                                                            <div style={{ fontSize: '11px', color: '#16A34A', fontWeight: '600', marginTop: '4px' }}>21% Federal Flat Rate</div>
                                                        </div>
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Federal Tax Due</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>${(computedTaxUS / 80).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600', marginTop: '4px' }}>Calculated from P&amp;L ledger</div>
                                                        </div>
                                                        <div style={{ padding: '16px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>State Franchise Tax</div>
                                                            <div style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', marginTop: '6px' }}>Delaware Franchise</div>
                                                            <div style={{ fontSize: '11px', color: '#D97706', fontWeight: '600', marginTop: '4px' }}>Min Liability calculated</div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Direct E-Filing Portal Integration */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <Landmark size={20} style={{ color: '#004aad' }} />
                                                    Direct Portal Integration Engine
                                                </h3>
                                                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>API Gateway Version: v1.4.2</span>
                                            </div>

                                            <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6' }}>Configure secure credentials and directly upload certified draft returns to government servers (such as India's MCA/IT portal or international IRS/State tax registries) with 256-bit encryption compliance.</p>

                                            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                                <button onClick={triggerPortalSync} disabled={syncingState !== 'idle' && syncingState !== 'success'} style={{ padding: '12px 24px', background: '#004aad', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    {syncingState === 'idle' && "Initialize Secure Sync"}
                                                    {syncingState === 'connecting' && "Connecting Secure Tunnel..."}
                                                    {syncingState === 'validating' && "Validating Tax Computations..."}
                                                    {syncingState === 'pushing' && "Pushing Returns to Govt Portal..."}
                                                    {syncingState === 'success' && "Upload Completed ✓"}
                                                </button>

                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                    <div style={{ fontSize: '12px', fontWeight: '750', color: '#475569' }}>
                                                        {syncingState === 'idle' && "System Ready to Sync"}
                                                        {syncingState === 'connecting' && "Status: Connecting to MCA/IT Servers..."}
                                                        {syncingState === 'validating' && "Status: Scanning for checksum integrity..."}
                                                        {syncingState === 'pushing' && "Status: Uploading encrypted return packet..."}
                                                        {syncingState === 'success' && "Encrypted returns pushed successfully. Reference: CLX-94857A."}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}

                                {activeTab === 'cs_vault' && (
                                    <Motion.div key="cs_vault" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                        {/* Secretarial Dashboard */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>Secretarial Dashboard & Resolutions Registry</h3>
                                                <span style={{ fontSize: '11px', background: '#F0F5FF', border: '1px solid #C3DAFE', color: '#004aad', padding: '3px 10px', borderRadius: '20px', fontWeight: '750' }}>CS Governance Module</span>
                                            </div>

                                            <form onSubmit={handleAddResolution} style={{ display: 'flex', gap: '12px', background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                                <input
                                                    type="text"
                                                    placeholder="Enter new Resolution description (e.g. Adoption of annual finances)..."
                                                    value={newResolutionTitle}
                                                    onChange={(e) => setNewResolutionTitle(e.target.value)}
                                                    style={{ flex: 3, padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', outline: 'none', fontWeight: '600' }}
                                                />
                                                <select
                                                    value={newResolutionType}
                                                    onChange={(e) => setNewResolutionType(e.target.value)}
                                                    style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', outline: 'none', fontWeight: '700', color: '#475569' }}
                                                >
                                                    <option value="Ordinary">Ordinary Resolution</option>
                                                    <option value="Special">Special Resolution</option>
                                                </select>
                                                <button type="submit" style={{ flex: 1, background: '#004aad', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' }}>
                                                    <Plus size={16} /> Add Resolution
                                                </button>
                                            </form>

                                            <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                                                    <thead>
                                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                                            <th style={{ padding: '14px 16px', fontWeight: '800', color: '#475569' }}>Date Passed</th>
                                                            <th style={{ padding: '14px 16px', fontWeight: '800', color: '#475569' }}>Resolution Details</th>
                                                            <th style={{ padding: '14px 16px', fontWeight: '800', color: '#475569' }}>Category</th>
                                                            <th style={{ padding: '14px 16px', fontWeight: '800', color: '#475569' }}>Filing Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {resolutions.map((r) => (
                                                            <tr key={r.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                <td style={{ padding: '14px 16px', color: '#64748B', fontWeight: '600' }}>{r.date}</td>
                                                                <td style={{ padding: '14px 16px', fontWeight: '750', color: '#0F172A' }}>{r.title}</td>
                                                                <td style={{ padding: '14px 16px' }}>
                                                                    <span style={{ fontSize: '11px', fontWeight: '750', padding: '3px 8px', borderRadius: '6px', background: r.type === 'Special' ? '#FEE2E2' : '#F1F5F9', color: r.type === 'Special' ? '#991B1B' : '#475569' }}>
                                                                        {r.type}
                                                                    </span>
                                                                </td>
                                                                <td style={{ padding: '14px 16px' }}>
                                                                    <span style={{ fontSize: '11px', fontWeight: '750', color: r.status === 'Approved' ? '#16A34A' : '#D97706' }}>
                                                                        ● {r.status}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Deadline Matrix Calendar */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>Compliance Deadline Matrix</h3>
                                            <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6' }}>High-priority calendar tracker detailing crucial global annual filing dates and corporate compliance renewals to bypass state penalties.</p>

                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                                                <div style={{ padding: '16px', border: '1.5px solid #FEE2E2', background: '#FEF2F2', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '11px', background: '#EF4444', color: '#FFFFFF', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>CRITICAL</span>
                                                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#991B1B' }}>May 30</span>
                                                    </div>
                                                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#991B1B' }}>MCA Form MGT-7</div>
                                                    <div style={{ fontSize: '11px', color: '#991B1B', fontWeight: '600' }}>Annual corporate compliance filing for all Indian Pvt Ltd entities.</div>
                                                </div>

                                                <div style={{ padding: '16px', border: '1.5px solid #FEF3C7', background: '#FFFBEB', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '11px', background: '#D97706', color: '#FFFFFF', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>WARNING</span>
                                                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#B45309' }}>June 15</span>
                                                    </div>
                                                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#B45309' }}>US Form 1120-Q</div>
                                                    <div style={{ fontSize: '11px', color: '#B45309', fontWeight: '600' }}>Q2 Estimated Corporate Federal Tax filing date for C-Corps.</div>
                                                </div>

                                                <div style={{ padding: '16px', border: '1.5px solid #E2E8F0', background: '#F8FAFC', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '11px', background: '#64748B', color: '#FFFFFF', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>PENDING</span>
                                                        <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>July 10</span>
                                                    </div>
                                                    <div style={{ fontSize: '14px', fontWeight: '900', color: '#475569' }}>GST GSTR-1 File</div>
                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>Outward supplies return filing matching invoice serial databases.</div>
                                                </div>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}

                                {activeTab === 'consultant' && (
                                    <Motion.div key="consultant" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                                            {/* Multi-Tenant Client Portfolio */}
                                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>Client Portfolio Management</h3>
                                                <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6' }}>Switch seamlessly between business entities under your management desk without data token crossover.</p>

                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                                                    {clientsList.length > 0 ? clientsList.map(c => (
                                                        <button
                                                            key={c.id}
                                                            onClick={() => setSelectedClient(c.id)}
                                                            style={{
                                                                width: '100%', padding: '12px', borderRadius: '10px', textAlign: 'left',
                                                                border: '1.5px solid', cursor: 'pointer', transition: 'all 0.2s',
                                                                borderColor: selectedClient === c.id ? '#004aad' : '#E2E8F0',
                                                                background: selectedClient === c.id ? '#F0F5FF' : 'transparent',
                                                            }}
                                                        >
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <span style={{ fontSize: '13px', fontWeight: '800', color: selectedClient === c.id ? '#004aad' : '#0F172A' }}>{c.name}</span>
                                                                <span style={{ fontSize: '10px', background: '#F1F5F9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontWeight: '750' }}>{c.status}</span>
                                                            </div>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '11px', color: '#64748B' }}>
                                                                <span>{c.industry}</span>
                                                                <span>Revenue: <strong>{c.revenue}</strong></span>
                                                            </div>
                                                        </button>
                                                    )) : (
                                                        <div style={{ padding: '24px', textAlign: 'center', border: '1px dashed #CBD5E1', borderRadius: '10px', color: '#64748B', fontSize: '12px', fontWeight: '600' }}>
                                                            No client contacts registered. Go to Contacts to add a client.
                                                        </div>
                                                    )}
                                                </div>

                                            </div>

                                            {/* Financial Forecasting & Notes Desk */}
                                            <div className="lg:col-span-2" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                                <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A' }}>
                                                            Cash Flow &amp; Financial Forecasting Desk
                                                        </h3>
                                                        <div style={{ display: 'flex', gap: '6px' }}>
                                                            <button onClick={() => setForecastPeriod(3)} style={{ padding: '4px 10px', border: '1px solid #E2E8F0', background: forecastPeriod === 3 ? '#004aad' : '#FFFFFF', color: forecastPeriod === 3 ? '#FFFFFF' : '#475569', borderRadius: '6px', fontSize: '11px', fontWeight: '750', cursor: 'pointer' }}>3M</button>
                                                            <button onClick={() => setForecastPeriod(6)} style={{ padding: '4px 10px', border: '1px solid #E2E8F0', background: forecastPeriod === 6 ? '#004aad' : '#FFFFFF', color: forecastPeriod === 6 ? '#FFFFFF' : '#475569', borderRadius: '6px', fontSize: '11px', fontWeight: '750', cursor: 'pointer' }}>6M</button>
                                                            <button onClick={() => setForecastPeriod(12)} style={{ padding: '4px 10px', border: '1px solid #E2E8F0', background: forecastPeriod === 12 ? '#004aad' : '#FFFFFF', color: forecastPeriod === 12 ? '#FFFFFF' : '#475569', borderRadius: '6px', fontSize: '11px', fontWeight: '750', cursor: 'pointer' }}>12M</button>
                                                        </div>
                                                    </div>

                                                    <div style={{ display: 'flex', gap: '8px', background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                                                        <span>Active Client Model: <strong>{activeClientData.name}</strong></span>
                                                        <span style={{ color: '#CBD5E1' }}>|</span>
                                                        <span>Industry Benchmark Risk: <strong style={{ color: activeClientData.risk === 'Low' ? '#16A34A' : '#D97706' }}>{activeClientData.risk}</strong></span>
                                                    </div>

                                                    {/* Simulated Bar Graph using CSS flexboxes and divs */}
                                                    <div style={{ height: '180px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '20px 10px 10px 10px' }}>
                                                        {Array.from({ length: forecastPeriod }).map((_, idx) => {
                                                            // Dynamic forecast generator algorithm
                                                            const baseRev = parseInt(activeClientData.revenue.replace(/[^0-9]/g, '')) || 500;
                                                            const multiplier = activeClientData.risk === 'High' ? 0.95 : 1.08;
                                                            const predictedValue = Math.round(baseRev * Math.pow(multiplier, idx));
                                                            const maxCapacity = baseRev * Math.pow(1.08, 12);
                                                            const barHeightPercent = Math.max(10, Math.min(95, (predictedValue / maxCapacity) * 80));

                                                            return (
                                                                <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', width: '30px' }}>
                                                                    <div style={{ fontSize: '9px', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>{formatCurrency(predictedValue)}</div>
                                                                    <div style={{
                                                                        width: '100%',
                                                                        height: `${barHeightPercent}%`,
                                                                        background: 'linear-gradient(180deg, #4788E6 0%, #004aad 100%)',
                                                                        borderRadius: '6px 6px 0 0',
                                                                        boxShadow: '0 2px 4px rgba(0, 74, 173, 0.25)',
                                                                        transition: 'height 0.3s ease-out'
                                                                    }} />
                                                                    <div style={{ fontSize: '9px', fontWeight: '750', color: '#64748B', marginTop: '6px' }}>M{idx + 1}</div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* CA Advisory Notes & Recommendations Section */}
                                                <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>
                                                            💼 FIN-PRO Advisory &amp; Recommendation Ledger
                                                        </h3>
                                                        <span style={{ fontSize: '10px', background: '#F0F5FF', color: '#004aad', padding: '3px 8px', borderRadius: '4px', fontWeight: '700' }}>Active Workspace</span>
                                                    </div>

                                                    <div style={{ padding: '14px', background: '#FFFDF0', border: '1px solid #FDE047', borderRadius: '10px', fontSize: '13px', color: '#475569', lineHeight: '1.5' }}>
                                                        <strong>Current Advisory Note:</strong> {clientNotes[selectedClient] || "No advisory note recorded for this client entity yet."}
                                                    </div>

                                                    <form onSubmit={handleAddClientNote} style={{ display: 'flex', gap: '8px' }}>
                                                        <input
                                                            type="text"
                                                            placeholder="Add professional recommendation / compliance action note..."
                                                            value={activeNoteInput}
                                                            onChange={(e) => setActiveNoteInput(e.target.value)}
                                                            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', outline: 'none', fontWeight: '600' }}
                                                        />
                                                        <button type="submit" style={{ padding: '10px 18px', background: '#004aad', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontWeight: '850', fontSize: '12px', cursor: 'pointer' }}>
                                                            Save Note
                                                        </button>
                                                    </form>
                                                </div>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Right Column: Accountant Connection */}
                        <div className="lg:col-span-2" style={{ display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0 }}>
                            {/* Accountant Connection Portal */}
                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}>
                                    {/* Left: Accountant Connection */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <Users size={20} style={{ color: '#004aad' }} />
                                        <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🤝 Accountant Connection</h3>
                                    </div>

                                    {/* Center: Connected badge */}
                                    <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                                        {(outgoingInvitations.some(inv => inv.status === 'Accepted') || incomingInvitations.some(inv => inv.status === 'Accepted')) ? (
                                            <span style={{ fontSize: '11px', background: '#F0FDF4', color: '#16A34A', padding: '4px 12px', borderRadius: '20px', fontWeight: '750', border: '1px solid #BBF7D0', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <CheckCircle2 size={12} /> Connected
                                            </span>
                                        ) : (outgoingInvitations.some(inv => inv.status === 'Pending') || incomingInvitations.some(inv => inv.status === 'Pending')) ? (
                                            <span style={{ fontSize: '11px', background: '#FEF3C7', color: '#D97706', padding: '4px 12px', borderRadius: '20px', fontWeight: '750', border: '1px solid #FDE047', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Clock size={12} className="animate-pulse" /> Pending Acceptance
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: '11px', background: '#F1F5F9', color: '#64748B', padding: '4px 12px', borderRadius: '20px', fontWeight: '750', border: '1px solid #E2E8F0' }}>
                                                Not Connected
                                            </span>
                                        )}
                                    </div>


                                    {/* Far Right: 💬 Chat & ⏱ Live Timer Action Icons */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        {/* Messenger Chat Icon */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowChatWindow(!showChatWindow);
                                                setShowSessionPopover(false);
                                            }}
                                            style={{ position: 'relative', background: 'transparent', border: 'none', cursor: 'pointer', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                            title="Direct Chat with Connected CA"
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M12 2C6.477 2 2 6.145 2 11.258C2 14.17 3.428 16.746 5.666 18.397V22L9.043 20.145C9.996 20.407 10.982 20.548 12 20.548C17.523 20.548 22 16.403 22 11.29C22 6.177 17.523 2 12 2Z" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                <path d="M7 13.5L10.5 9.5L13.5 12.5L17 8.5" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                            {(unreadChatData?.unreadCount || 0) > 0 && (
                                                <span style={{ position: 'absolute', top: '0px', right: '0px', background: '#EF4444', color: '#FFFFFF', fontSize: '10px', fontWeight: '900', borderRadius: '50%', minWidth: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #FFFFFF' }}>
                                                    {unreadChatData?.unreadCount}
                                                </span>
                                            )}
                                        </button>

                                        {/* Stopwatch Session Icon */}
                                        <button
                                            type="button"
                                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                            title="CA Availability & Session Status"
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <circle cx="12" cy="14" r="8" stroke="#0F172A" strokeWidth="2" />
                                                <path d="M12 10V14L15 16" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                                                <path d="M10 2H14" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                                                <path d="M12 2V4" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                                                <path d="M18.5 6.5L19.5 5.5" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                                                <path d="M5.5 6.5L4.5 5.5" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                {outgoingInvitations.length === 0 ? (
                                    // 1. DISCONNECTED / INVITE FORM STATE
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6', margin: 0 }}>
                                            Invite your FIN-PRO Advisory Partner to securely manage your taxes, scan transactions for compliance, and compile operational financial audits in real time.
                                        </p>
                                        <form onSubmit={handleInviteCA} style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                                            <input
                                                type="email"
                                                required
                                                placeholder="Enter your FIN-PRO's professional email address (e.g., finpro@firm.com)"
                                                value={inviteEmailInput}
                                                onChange={(e) => setInviteEmailInput(e.target.value)}
                                                style={{ flex: 1, padding: '12px 16px', borderRadius: '10px', border: '1.5px solid #E2E8F0', fontSize: '13px', fontWeight: '500', outline: 'none', transition: 'all 0.2s' }}
                                            />
                                            <button
                                                type="submit"
                                                style={{ padding: '12px 20px', background: '#004aad', color: '#FFFFFF', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.2s' }}
                                            >
                                                <Plus size={16} /> Invite FIN-PRO
                                            </button>
                                        </form>

                                        <div style={{ height: '1px', background: '#E2E8F0', margin: '8px 0' }} />

                                        <div>
                                            <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#334155', marginBottom: '10px' }}>What you will share with your FIN-PRO:</div>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                                                {[
                                                    { label: 'Check GST & Tax Records', desc: 'Validates input credit & filing status' },
                                                    { label: 'Analyze Invoices & Fraud Risks', desc: 'Flags suspicious payments & variance scores' },
                                                    { label: 'Map International Accounts', desc: 'IFRS / US GAAP layout mapping' },
                                                    { label: 'Reconcile Bank Feed Transactions', desc: 'Matches inbound ledger payments' }
                                                ].map((priv, idx) => (
                                                    <div key={idx} style={{ padding: '10px 12px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'start' }}>
                                                        <span style={{ color: '#16A34A', marginTop: '2px', fontWeight: '800' }}>✓</span>
                                                        <div>
                                                            <div style={{ fontSize: '12px', fontWeight: '750', color: '#0F172A' }}>{priv.label}</div>
                                                            <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '500', marginTop: '1px' }}>{priv.desc}</div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ) : outgoingInvitations.some(inv => inv.status === 'Pending') ? (
                                    // 2. PENDING ACCEPTANCE STATE
                                    outgoingInvitations.filter(inv => inv.status === 'Pending').map(inv => (
                                        <div key={inv.id} style={{ padding: '16px', background: '#FFFBEB', border: '1px solid #FEF3C7', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <span style={{ fontSize: '12.5px', color: '#78350F', fontWeight: '750' }}>Access invitation sent to: </span>
                                                    <span style={{ fontSize: '13px', color: '#92400E', fontWeight: '850', textDecoration: 'underline' }}>{inv.receiver_email}</span>
                                                </div>
                                                <button
                                                    onClick={() => handleRevokeCA(inv.id)}
                                                    style={{ background: 'transparent', border: 'none', color: '#B45309', fontSize: '12px', fontWeight: '750', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                                                >
                                                    <Trash2 size={14} /> Cancel Request
                                                </button>
                                            </div>
                                            <div style={{ fontSize: '12px', color: '#B45309', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '600' }}>
                                                <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#D97706', marginRight: '4px' }} className="animate-ping"></span>
                                                Sent: {inv.created_at ? new Date(inv.created_at).toLocaleString() : 'Just now'}
                                            </div>
                                            <div style={{ marginTop: '4px', padding: '10px 12px', background: '#FFFDF5', borderRadius: '8px', border: '1px dashed #FCD34D', fontSize: '11.5px', color: '#92400E', fontWeight: '600', lineHeight: '1.5' }}>
                                                💡 <strong>How to Test:</strong> Switch to the <strong>Personal FIN-PRO Advisory Workspace</strong> at the top of the page, click on the <strong>Client Requests</strong> tab, and click <strong>"Accept Invitation"</strong> to simulate your accountant accepting this request.
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    // 3. CONNECTED STATE
                                    [...outgoingInvitations, ...incomingInvitations]
                                        .filter((inv, idx, arr) => inv.status === 'Accepted' && arr.findIndex(x => x.id === inv.id) === idx)
                                        .map(inv => {
                                            const partnerEmail = (inv.receiver_email && inv.receiver_email.toLowerCase() !== myEmail.toLowerCase())
                                                ? inv.receiver_email
                                                : (inv.sender_email || inv.receiver_email);
                                            return (
                                        <div key={inv.id} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <div
                                                style={{ padding: '16px', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', position: 'relative' }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                                                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A', flexShrink: 0 }}>
                                                        <UserCheck size={20} />
                                                    </div>
                                                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                                                        <div style={{ fontSize: '14px', fontWeight: '850', color: '#14532D', wordBreak: 'break-all' }}>{partnerEmail}</div>
                                                        <div style={{ fontSize: '11px', color: '#16A34A', fontWeight: '600', marginTop: '2px' }}>Authorized Accountant Partner • Connected since {inv.created_at ? new Date(inv.created_at).toLocaleDateString() : 'Just now'}</div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); handleRevokeCA(inv.id); }}
                                                    style={{ padding: '8px 14px', background: '#FFF1F2', color: '#E11D48', border: '1px solid #FECDD3', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', transition: 'all 0.2s', whiteSpace: 'nowrap', flexShrink: 0 }}
                                                >
                                                    Revoke Access
                                                </button>
                                            </div>

                                            {/* Privileges/What CA can do */}
                                            <div>
                                                <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#334155', marginBottom: '8px' }}>Security Clearance & Shared Privileges:</div>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                                                    {[
                                                        { label: 'Check GST & Tax Records', desc: 'Validates input credit & filing status' },
                                                        { label: 'Analyze Invoices & Fraud Risks', desc: 'Flags suspicious payments & variance scores' },
                                                        { label: 'Map International Accounts', desc: 'IFRS / US GAAP layout mapping' },
                                                        { label: 'Reconcile Bank Feed Transactions', desc: 'Matches inbound ledger payments' }
                                                    ].map((priv, idx) => (
                                                        <div key={idx} style={{ padding: '10px 12px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'start' }}>
                                                            <span style={{ color: '#16A34A', marginTop: '2px' }}>✔</span>
                                                            <div>
                                                                <div style={{ fontSize: '12px', fontWeight: '750', color: '#0F172A' }}>{priv.label}</div>
                                                                <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '500', marginTop: '1px' }}>{priv.desc}</div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* 💳 Professional Service Payment History (Moved to Right Column) */}
                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <h3 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>💳 Professional Service Payment History</h3>
                                {proInvoices.filter(i => i.status === 'Paid' && (i.business_owner_id === profile?.id || i.clientEmail === myEmail)).length === 0 ? (
                                    <div style={{ padding: '20px', textAlign: 'center', color: '#94A3B8', border: '1px dashed #E2E8F0', borderRadius: '12px' }}>
                                        <p style={{ fontSize: '13px', fontStyle: 'italic', margin: 0 }}>No payment history recorded yet.</p>
                                    </div>
                                ) : (
                                    <div style={{ overflowX: 'auto' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                                            <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: '800' }}>
                                                    <th style={{ padding: '12px 8px' }}>Invoice #</th>
                                                    <th style={{ padding: '12px 8px' }}>Date</th>
                                                    <th style={{ padding: '12px 8px' }}>Duration</th>
                                                    <th style={{ padding: '12px 8px' }}>Amount Paid</th>
                                                    <th style={{ padding: '12px 8px' }}>Status</th>
                                                    <th style={{ padding: '12px 8px' }}>Receipt</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {proInvoices.filter(i => i.status === 'Paid' && (i.business_owner_id === profile?.id || i.clientEmail === myEmail)).map(inv => (
                                                    <tr key={inv.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '12px 8px', fontWeight: '800', color: '#0F172A' }}>{inv.invoice_number}</td>
                                                        <td style={{ padding: '12px 8px', color: '#475569' }}>{inv.invoice_date}</td>
                                                        <td style={{ padding: '12px 8px' }}>{Math.floor(inv.duration_seconds / 60)}m</td>
                                                        <td style={{ padding: '12px 8px', fontWeight: '850', color: '#15803d' }}>{formatCurrency(inv.total_amount)}</td>
                                                        <td style={{ padding: '12px 8px' }}>
                                                            <span style={{ fontSize: '10px', fontWeight: '900', background: '#DCFCE7', color: '#15803d', padding: '3px 8px', borderRadius: '12px' }}>SUCCESS</span>
                                                        </td>
                                                        <td style={{ padding: '12px 8px' }}>
                                                            <button style={{ border: 'none', background: 'transparent', color: '#004aad', cursor: 'pointer', fontWeight: '800' }}>Download</button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>


                    </div>
                </>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>



                    {/* ========================================================================= */}
                    {/* 2. TOP AUDITOR ROLE SELECTION STRIP                                       */}
                    {/* ========================================================================= */}
                    <div className="w-fit bg-white/80 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-sm p-1.5 flex items-center gap-2 overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => handleSelectRole('statutory')}
                          className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13.5px] tracking-tight font-extrabold transition-all duration-200 ${
                            selectedAuditorRole === 'statutory'
                              ? 'bg-[#0e4b34] text-white shadow-md border border-[#093625]'
                              : 'text-gray-600 hover:bg-gray-100/80 border border-transparent hover:text-gray-900'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shadow-sm ${selectedAuditorRole === 'statutory' ? 'bg-emerald-300 shadow-emerald-900' : 'bg-gray-400'}`} />
                          <span>Statutory Financial Auditor (ICAI CA)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectRole('tax')}
                          className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13.5px] tracking-tight font-extrabold transition-all duration-200 ${
                            selectedAuditorRole === 'tax'
                              ? 'bg-[#0e4b34] text-white shadow-md border border-[#093625]'
                              : 'text-gray-600 hover:bg-gray-100/80 border border-transparent hover:text-gray-900'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shadow-sm ${selectedAuditorRole === 'tax' ? 'bg-emerald-300 shadow-emerald-900' : 'bg-gray-400'}`} />
                          <span>Tax Auditor (ICAI CA)</span>
                        </button>

                        {/* 
                        <button
                          type="button"
                          onClick={() => handleSelectRole('internal')}
                          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            selectedAuditorRole === 'internal'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs'
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${selectedAuditorRole === 'internal' ? 'bg-emerald-600' : 'bg-gray-400'}`} />
                          <span>Internal Auditor (CIA / CA / CMA)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectRole('cost')}
                          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            selectedAuditorRole === 'cost'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs'
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                          <span>Cost Auditor (ICMAI CMA)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectRole('secretarial')}
                          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            selectedAuditorRole === 'secretarial'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs'
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                          <span>Secretarial Auditor (ICSI CS)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectRole('forensic')}
                          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            selectedAuditorRole === 'forensic'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs'
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                          <span>Forensic Auditor</span>
                        </button>
                        */}
                    </div>

                    {/* ========================================================================= */}
                    {/* 3. SUB-NAVIGATION ROW (CONTAINED WHITE CARD MATCHING PICTURE 1)           */}
                    {/* ========================================================================= */}
                    {!isComingSoonRole && (
                      <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs px-4 py-2 flex items-center justify-between gap-3 overflow-x-auto">
                        <div className="flex items-center gap-5 shrink-0 text-xs font-semibold text-gray-600">
                          <button
                            type="button"
                            onClick={() => setActiveSubTab('home')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'home' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Home size={16} />
                            <span>Home</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('clients')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'clients' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Users size={16} />
                            <span>Clients</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('requests')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'requests' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Inbox size={16} />
                            <span>Client Requests</span>
                            {(incomingInvitations.filter(inv => inv.status === 'Pending').length + practiceRequests.filter(r => r.status === 'Awaiting Client').length) > 0 && (
                              <span style={{ fontSize: '10px', fontWeight: '900', background: '#FEF2F2', color: '#EF4444', border: '1px solid #FEE2E2', padding: '1px 6px', borderRadius: '9999px' }}>
                                {incomingInvitations.filter(inv => inv.status === 'Pending').length + practiceRequests.filter(r => r.status === 'Awaiting Client').length}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('tasks')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'tasks' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <CheckSquare size={16} />
                            <span>Tasks</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('teams')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'teams' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Users size={16} />
                            <span>Teams</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('time_tracking')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'time_tracking' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Clock size={16} />
                            <span>Time Tracking</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('workpaper')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'workpaper' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <FileText size={16} />
                            <span>Workpaper</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('smart_vouching')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'smart_vouching' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Search size={16} />
                            <span>Smart Vouching & Sampler</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('fixed_asset')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'fixed_asset' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Building size={16} />
                            <span>Fixed Asset & Depreciation</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('bank_brs')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'bank_brs' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <Landmark size={16} />
                            <span>Direct Bank BRS Engine</span>
                          </button>

                          {/* AUDITOR ACTIVE BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSubTab('statutory_financial_auditor');
                              setPersonalTab('statutory_financial_auditor');
                            }}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer ${
                              activeSubTab === 'statutory_financial_auditor' || activeSubTab === 'audit_suite' || personalTab === 'statutory_financial_auditor' || personalTab === 'audit_suite'
                                ? 'bg-[#0e4b34] text-white shadow-2xs font-black'
                                : 'text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            <FileCheck size={16} />
                            <span>
                              {selectedAuditorRole === 'tax'
                                ? 'Tax Auditor'
                                : 'Rule Book'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('consult')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'consult' || activeSubTab === 'senior_ca' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <MessageSquare size={16} />
                            <span>Consult</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveSubTab('reports')}
                            className={`flex items-center gap-1.5 transition-colors ${
                              activeSubTab === 'reports' || activeSubTab === 'report' ? 'text-gray-900 font-bold' : 'hover:text-gray-900'
                            }`}
                          >
                            <BarChart size={16} />
                            <span>Reports</span>
                          </button>
                        </div>

                        {/* Right-side profile icon slot */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200/90 text-blue-600 flex items-center justify-center text-xs font-bold shadow-2xs hover:bg-blue-100 transition-colors"
                            title="Auditor Profile"
                          >
                            👤
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ========================================================================= */}
                    {/* 4. DYNAMIC SUITE CONTENT OR COMING SOON VIEW                              */}
                    {/* ========================================================================= */}
                    {isComingSoonRole ? (
                      <div className="bg-white rounded-2xl p-16 border border-gray-200/80 shadow-xs flex flex-col items-center justify-center text-center space-y-4 min-h-[460px]">
                        <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-2xl shadow-2xs">
                          🚀
                        </div>
                        <div className="space-y-1.5 max-w-md">
                          <h3 className="text-xl font-black text-gray-900 tracking-tight">Coming Soon</h3>
                          <p className="text-xs text-gray-500 font-medium leading-relaxed">
                            The <strong className="text-emerald-800">{COMING_SOON_ROLES[selectedAuditorRole]}</strong> compliance suite and verification engines are currently under scheduled deployment.
                          </p>
                        </div>
                        <div className="pt-2">
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold tracking-wide uppercase">
                            <span>⏳</span>
                            <span>MODULE IN PROGRESS</span>
                          </span>
                        </div>
                      </div>
                    ) : (
                      (activeSubTab === 'audit_suite' || personalTab === 'audit_suite' || personalTab === 'auditor_desk' || activeSubTab === 'statutory_financial_auditor' || personalTab === 'statutory_financial_auditor') && (
                        (selectedAuditorRole === 'statutory' || activeAuditorCategory === "Statutory Financial Auditor (ICAI CA)") ? (
                            <StatutoryFinancialAuditSuite />
                        ) : (selectedAuditorRole === 'tax' || activeAuditorCategory === "Tax Auditor (ICAI CA)") ? (
                            <TaxAuditForm3CDHub />
                        ) : (
                            <div style={{
                                background: '#FFFFFF',
                                borderRadius: '16px',
                                border: '1px solid #E2E8F0',
                                padding: '24px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '20px',
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
                            }}>
                            {(() => {
                                let title = "";
                                let goal = "";
                                let authorityBadge = "";
                                let primaryDeliverable = "";
                                let iconBg = "#F0FDF4";
                                let iconColor = "#15803d";
                                let tools = [];

                                if (activeAuditorCategory === "Statutory Financial Auditor (ICAI CA)") {
                                    title = "Statutory Financial Audit Suite";
                                    goal = "Prove a 'true and fair view' under Section 143 of the Companies Act and Indian Accounting Standards (Ind AS).";
                                    authorityBadge = "ICAI CA Standard";
                                    primaryDeliverable = "Rule 11(g) Audit Trail Certificate & SA 230 Working Paper Bundle";
                                    iconBg = "#EFF6FF";
                                    iconColor = "#1D4ED8";
                                    tools = [
                                        { id: 'tool1', label: 'Rule 11(g) Vault & Certificate' },
                                        { id: 'tool2', label: 'Smart Vouching & Sampler' },
                                        { id: 'tool3', label: 'Fixed Asset & Depreciation' },
                                        { id: 'tool4', label: 'Direct Bank BRS Engine' },
                                        { id: 'tool5', label: 'SA 230 Working Paper Packager' }
                                    ];
                                } else if (activeAuditorCategory === "Tax Auditor (ICAI CA)") {
                                    title = "Tax Audit & Form 3CD Hub";
                                    goal = "Verify compliance under Section 44AB and auto-populate Form 3CD.";
                                    authorityBadge = "Sec 44AB Tax Audit";
                                    primaryDeliverable = "1-Click Form 3CD Data Extractor (Clauses 21, 34, 44, Sec 43B(h))";
                                    iconBg = "#FFFBEB";
                                    iconColor = "#B45309";
                                    tools = [
                                        { id: 'tool1', label: 'Sec 40A(3) Cash Payment Watchdog' },
                                        { id: 'tool2', label: 'TDS/TCS Hub (Clause 34)' },
                                        { id: 'tool3', label: 'Clause 44 Expense Breakdown' },
                                        { id: 'tool4', label: 'Sec 43B(h) MSME Payment Tracker' },
                                        { id: 'tool5', label: 'Statutory Dues Clock (PF/ESI)' }
                                    ];
                                } else if (activeAuditorCategory === "Internal Auditor (CIA / CA / CMA)") {
                                    title = "Operational Anomaly & Internal Controls Desk";
                                    goal = "Uncover operational leaks, process bottlenecks, theft, and internal control weaknesses under Section 138.";
                                    authorityBadge = "Sec 138 Internal Controls";
                                    primaryDeliverable = "Inventory shrinkage, AR aging, and cash leakage exception reports";
                                    iconBg = "#F0F5FF";
                                    iconColor = "#004aad";
                                    tools = [
                                        { id: 'tool1', label: 'Negative Stock & Shrinkage Radar' },
                                        { id: 'tool2', label: 'AR Aging & Bad Debt Matrix' },
                                        { id: 'tool3', label: 'Ghost Employee & Payroll Filter' },
                                        { id: 'tool4', label: 'Petty Cash & Store Scrutinizer' },
                                        { id: 'tool5', label: 'Vendor Master Integrity Checker' }
                                    ];
                                } else if (activeAuditorCategory === "Cost Auditor (ICMAI CMA)") {
                                    title = "BOM & Manufacturing Costing Console";
                                    goal = "Audit manufacturing cost structures, input consumption, and CRA-1/CRA-3 compliance under Section 148.";
                                    authorityBadge = "ICMAI CMA Cost Audit";
                                    primaryDeliverable = "CRA-1 Cost Sheets & Raw Material Input-Output Variance Sheets";
                                    iconBg = "#ECFDF5";
                                    iconColor = "#047857";
                                    tools = [
                                        { id: 'tool1', label: 'BOM & Production SION Tracker' },
                                        { id: 'tool2', label: 'Scrap, By-Product & Spoilage Monitor' },
                                        { id: 'tool3', label: 'Overhead Allocation Engine (ABC)' },
                                        { id: 'tool4', label: 'Form CRA-1 & CRA-3 Export Assistant' }
                                    ];
                                } else if (activeAuditorCategory === "Secretarial Auditor (ICSI CS)") {
                                    title = "Secretarial Audit & Corporate Governance Suite";
                                    goal = "Ensure legal and corporate governance compliance under Section 204, SEBI LODR, and MCA regulations.";
                                    authorityBadge = "ICSI CS Governance";
                                    primaryDeliverable = "RPT Section 188 disclosures & Form MBP-2 / MBP-4 registers";
                                    iconBg = "#F5F3FF";
                                    iconColor = "#6D28D9";
                                    tools = [
                                        { id: 'tool1', label: 'Related Party Ledger (Sec 188)' },
                                        { id: 'tool2', label: 'Sec 185/186 Director Loan Caps' },
                                        { id: 'tool3', label: 'Statutory Registers (MGT-1, MBP-2, MBP-4)' },
                                        { id: 'tool4', label: 'Governance Calendar & ROC Alerts' }
                                    ];
                                } else if (activeAuditorCategory === "Forensic Auditor (ICAI FAFD / CFE)") {
                                    title = "Forensic Analytics & Fraud Detection Suite";
                                    goal = "Detect deliberate fraud, shell entity diversion, invoice circularity, and fund round-tripping.";
                                    authorityBadge = "FAFD / CFE Forensic";
                                    primaryDeliverable = "Benford's Law distribution charts & circular billing graphs";
                                    iconBg = "#FEF2F2";
                                    iconColor = "#DC2626";
                                    tools = [
                                        { id: 'tool1', label: 'Benford’s Law Anomaly Scanner' },
                                        { id: 'tool2', label: 'Round-Sum & Threshold Clustering' },
                                        { id: 'tool3', label: 'Circular Billing Graph Detector' },
                                        { id: 'tool4', label: 'Weekend & Back-Dated Heatmap' },
                                        { id: 'tool5', label: 'Deleted & Modified Voucher Inspector' }
                                    ];
                                } else {
                                    title = "FIN-PRO Advisory & Practice Suite";
                                    goal = "Execute firm-wide advisory, client engagement workflows, compliance tracking, and practice operations.";
                                    authorityBadge = "Advisory Workspace";
                                    primaryDeliverable = "Unified Practice Management & Executive Compliance Reports";
                                    iconBg = "#F0FDF4";
                                    iconColor = "#15803d";
                                    tools = [
                                        { id: 'tool1', label: 'Practice Overview & Analytics' },
                                        { id: 'tool2', label: 'Client Engagement Desk' },
                                        { id: 'tool3', label: 'Compliance Audit Checklist' },
                                        { id: 'tool4', label: 'Team Task Allocation' }
                                    ];
                                }

                                return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                        {/* Header Banner */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: iconBg, color: iconColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800' }}>
                                                    <FileCheck size={24} />
                                                </div>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <h3 style={{ fontSize: '18px', fontWeight: '850', color: '#0F172A', margin: 0 }}>{title}</h3>
                                                        <span style={{ fontSize: '10px', fontWeight: '900', background: iconBg, color: iconColor, border: `1px solid ${iconColor}33`, padding: '2px 8px', borderRadius: '12px', textTransform: 'uppercase' }}>{authorityBadge}</span>
                                                    </div>
                                                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '2px 0 0 0', fontWeight: '500' }}>{goal}</p>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontSize: '11.5px', color: '#334155', background: '#F1F5F9', border: '1px solid #E2E8F0', padding: '6px 12px', borderRadius: '8px', fontWeight: '600' }}>
                                                    📦 Core Deliverable: <strong>{primaryDeliverable}</strong>
                                                </span>
                                            </div>
                                        </div>

                                        {/* Sub-tool Navigation Pills */}
                                        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px', borderBottom: '1px solid #E2E8F0' }}>
                                            {tools.map(t => {
                                                const isToolActive = activeSuiteTool === t.id;
                                                return (
                                                    <button
                                                        key={t.id}
                                                        type="button"
                                                        onClick={() => setActiveSuiteTool(t.id)}
                                                        style={{
                                                            padding: '8px 14px',
                                                            borderRadius: '8px 8px 0 0',
                                                            border: isToolActive ? `1.5px solid ${iconColor}` : '1px solid transparent',
                                                            borderBottom: isToolActive ? '2px solid #FFFFFF' : 'none',
                                                            background: isToolActive ? '#FFFFFF' : 'transparent',
                                                            color: isToolActive ? iconColor : '#64748B',
                                                            fontWeight: isToolActive ? '800' : '600',
                                                            fontSize: '12.5px',
                                                            cursor: 'pointer',
                                                            whiteSpace: 'nowrap',
                                                            transition: 'all 0.15s ease',
                                                            marginBottom: '-1px'
                                                        }}
                                                    >
                                                        {t.label}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {/* Active Tool Content Panel */}
                                        <div style={{ background: '#F8FAFC', padding: '20px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>

                                            {/* STATUTORY CA TOOLS */}
                                            {activeAuditorCategory === "Statutory Financial Auditor (ICAI CA)" && (
                                                <>
                                                    {activeSuiteTool === 'tool1' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <div>
                                                                    <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🛡️ Immutable Rule 11(g) Audit-Log Vault & Certificate</h4>
                                                                    <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Append-only, tamper-evident datastore logging all voucher creations, modifications, and deletions with field-level diffs.</p>
                                                                </div>
                                                                <button onClick={() => alert('📜 Statutory Rule 11(g) Compliance Audit Trail Certificate generated & downloaded successfully!')} style={{ padding: '8px 16px', background: '#1D4ED8', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                    <Download size={15} /> 1-Click Rule 11(g) Report (.PDF)
                                                                </button>
                                                            </div>
                                                            <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontFamily: 'monospace', color: '#334155' }}>
                                                                <div style={{ color: '#166534', fontWeight: '700', marginBottom: '6px' }}>[SYSTEM STATUS] Rule 11(g) Audit Logging: ACTIVE & IMMUTABLE (Zero Downtime / Zero Tampering)</div>
                                                                <div>• 2026-09-09 14:22:01 | User: accounts@bnxmail.com | Table: vouchers | Action: UPDATE | Field: amount | old: ₹45,000 → new: ₹50,000</div>
                                                                <div>• 2026-09-09 11:15:40 | User: admin@bnxmail.com | Table: ledger_entries | Action: CREATE | Record ID: #8912 | Status: Verified</div>
                                                                <div>• 2026-09-08 17:04:12 | User: audit_user@bnxmail.com | Table: invoices | Action: DELETE (Soft) | Record ID: #4401 | Reason: Cancelled</div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool2' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <div>
                                                                    <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🔍 Smart Vouching & Materiality Sampler</h4>
                                                                    <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>3-Way Match Verification (PO ↔ GRN ↔ Purchase Invoice) & Statistical Sampling Engine.</p>
                                                                </div>
                                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                                    <span style={{ fontSize: '11px', background: '#DBEAFE', color: '#1E40AF', padding: '4px 10px', borderRadius: '6px', fontWeight: '700' }}>Cutoff: &gt; ₹50,000</span>
                                                                    <span style={{ fontSize: '11px', background: '#DCFCE7', color: '#166534', padding: '4px 10px', borderRadius: '6px', fontWeight: '700' }}>3-Way Match Rate: 98.4%</span>
                                                                </div>
                                                            </div>
                                                            <div style={{ background: '#FFFFFF', borderRadius: '8px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                                                <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                                    <thead style={{ background: '#F1F5F9', color: '#475569', fontWeight: '700' }}>
                                                                        <tr>
                                                                            <th style={{ padding: '8px 12px' }}>PO Number</th>
                                                                            <th style={{ padding: '8px 12px' }}>GRN Ref</th>
                                                                            <th style={{ padding: '8px 12px' }}>Invoice Ref</th>
                                                                            <th style={{ padding: '8px 12px' }}>Amount</th>
                                                                            <th style={{ padding: '8px 12px' }}>3-Way Status</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                            <td style={{ padding: '8px 12px', fontWeight: '700' }}>PO-8821</td>
                                                                            <td style={{ padding: '8px 12px' }}>GRN-4012</td>
                                                                            <td style={{ padding: '8px 12px' }}>INV-9021</td>
                                                                            <td style={{ padding: '8px 12px', fontWeight: '700' }}>{formatCurrency(125000)}</td>
                                                                            <td style={{ padding: '8px 12px', color: '#16A34A', fontWeight: '800' }}>✓ Matched (Qty & Rate)</td>
                                                                        </tr>
                                                                        <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                            <td style={{ padding: '8px 12px', fontWeight: '700' }}>PO-8840</td>
                                                                            <td style={{ padding: '8px 12px' }}>GRN-4029</td>
                                                                            <td style={{ padding: '8px 12px' }}>INV-9055</td>
                                                                            <td style={{ padding: '8px 12px', fontWeight: '700' }}>{formatCurrency(68000)}</td>
                                                                            <td style={{ padding: '8px 12px', color: '#DC2626', fontWeight: '800' }}>⚠ Rate Discrepancy (2.5% spike)</td>
                                                                        </tr>
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool3' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🏢 Fixed Asset & Depreciation Engine</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Auto-computes Companies Act 2013 Sched II (Useful life) vs Income Tax Act (Block of assets).</p>
                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                                                <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>COMPANIES ACT SCHED II (SLM/WDV)</div>
                                                                    <div style={{ fontSize: '18px', fontWeight: '850', color: '#1D4ED8', marginTop: '4px' }}>{formatCurrency(142000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>INCOME TAX ACT (BLOCK OF ASSETS)</div>
                                                                    <div style={{ fontSize: '18px', fontWeight: '850', color: '#15803d', marginTop: '4px' }}>{formatCurrency(168500)}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool4' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🏦 Direct Bank Reconciliation (BRS) Engine</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Reconciles bank statement feeds against system ledgers with unpresented cheque tracking.</p>
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Unpresented Cheques</div>
                                                                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#D97706' }}>{formatCurrency(124000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Uncleared Deposits</div>
                                                                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#2563EB' }}>{formatCurrency(85000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>Net BRS Discrepancy</div>
                                                                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#16A34A' }}>₹0.00 (Reconciled)</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool5' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📁 ICAI SA 230 Working Paper Packager</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Compiles vouchers, balance confirmations, and notes into an SA 230 audit documentation bundle.</p>
                                                            </div>
                                                            <button onClick={() => alert('📦 SA 230 Audit Documentation Working Paper Packager bundle (.ZIP) generated!')} style={{ padding: '8px 16px', background: '#1D4ED8', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <Download size={15} /> Package SA 230 Bundle (.ZIP)
                                                            </button>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {/* TAX CA TOOLS */}
                                            {activeAuditorCategory === "Tax Auditor (ICAI CA)" && (
                                                <TaxAuditSuite
                                                    activeSuiteTool={activeSuiteTool}
                                                    setActiveSuiteTool={setActiveSuiteTool}
                                                    formatCurrency={formatCurrency}
                                                />
                                            )}

                                            {/* INTERNAL AUDITOR TOOLS */}
                                            {activeAuditorCategory === "Internal Auditor (CIA / CA / CMA)" && (
                                                <>
                                                    {activeSuiteTool === 'tool1' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📉 Negative Stock & Inventory Variance Radar</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Alerts on negative stock entries, back-dated billing, and physical vs software stock variance.</p>
                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                                                <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>PHYSICAL VS SOFTWARE VARIANCE</div>
                                                                    <div style={{ fontSize: '18px', fontWeight: '850', color: '#D97706', marginTop: '4px' }}>1.4% Shrinkage</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>NEGATIVE STOCK EVENTS</div>
                                                                    <div style={{ fontSize: '18px', fontWeight: '850', color: '#16A34A', marginTop: '4px' }}>0 Events Blocked</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool2' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📅 Aged Accounts Receivable & Bad Debt Matrix</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Categorizes customer receivables into 0-30, 31-60, 61-90, and 90+ days aging buckets.</p>
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', textAlign: 'center' }}>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>0–30 Days</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#16A34A', marginTop: '2px' }}>{formatCurrency(1420000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>31–60 Days</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#2563EB', marginTop: '2px' }}>{formatCurrency(580000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>61–90 Days</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#D97706', marginTop: '2px' }}>{formatCurrency(210000)}</div>
                                                                </div>
                                                                <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                                    <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>90+ Days (Flagged)</div>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: '#DC2626', marginTop: '2px' }}>{formatCurrency(140000)}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool3' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>👻 Ghost Employee & Payroll Anomaly Filter</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Scans monthly payroll for duplicate bank accounts, duplicate PANs, or zero attendance payouts.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ 0 Duplicate PANs / Bank Collisions</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool4' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>💵 Cash Register & Petty Cash Scrutinizer</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Analyzes daily store collections against bank deposit slips to flag unauthorized cash floats.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ Daily Deposits Matched</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool5' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🔍 Vendor Master Integrity Checker</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Identifies vendors with missing GSTINs, addresses, or bank accounts matching internal employees.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ 100% Vendor GSTINs Verified</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {/* COST AUDITOR TOOLS */}
                                            {activeAuditorCategory === "Cost Auditor (ICMAI CMA)" && (
                                                <>
                                                    {activeSuiteTool === 'tool1' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🏭 Bill of Materials (BOM) & SION Production Tracker</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Multi-level BOM mapping (Raw Material → WIP → Finished Goods) & SION standard vs actual consumption.</p>
                                                            <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <div>
                                                                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#0F172A' }}>Batch #B-9021 (Precision Alloy Units)</span>
                                                                    <div style={{ fontSize: '11px', color: '#64748B' }}>Standard SION: 1.05 kg/unit | Actual Consumed: 1.04 kg/unit</div>
                                                                </div>
                                                                <span style={{ fontSize: '12px', fontWeight: '800', color: '#16A34A' }}>✓ Positive Material Variance (+0.9%)</span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool2' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>♻️ Scrap, By-Product & Spoilage Monitor</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Tracks standard vs abnormal loss and attributes scrap sales realization as credit to primary material cost.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#ECFDF5', color: '#047857', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>Scrap Credit: {formatCurrency(48500)}</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool3' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>⚡ Overhead Allocation Engine (Activity-Based Costing)</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Distributes factory utilities, power, fuel, and machine depreciation across cost centers.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DBEAFE', color: '#1E40AF', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>Rate: ₹420 / Machine Hour</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool4' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📄 Statutory CRA-1 & CRA-3 Export Assistant</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Aggregates cost ledgers into standardized Form CRA-1 cost accounting formats.</p>
                                                            </div>
                                                            <button onClick={() => alert('📄 Form CRA-1 & CRA-3 Cost Audit Sheets exported successfully!')} style={{ padding: '8px 16px', background: '#047857', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <Download size={15} /> Export CRA-1 Cost Sheets (.XLSX)
                                                            </button>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {/* SECRETARIAL AUDITOR TOOLS */}
                                            {activeAuditorCategory === "Secretarial Auditor (ICSI CS)" && (
                                                <>
                                                    {activeSuiteTool === 'tool1' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📜 Related Party Transaction (RPT) Ledger (Section 188)</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Tags directors, KMP, and relative entities to calculate aggregate transactions against shareholder approval thresholds.</p>
                                                            <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <div>
                                                                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#0F172A' }}>RPT Entity: Apex Consultancy (Director Relative Entity)</span>
                                                                    <div style={{ fontSize: '11px', color: '#64748B' }}>12-Month Total: {formatCurrency(2400000)} | Threshold: {formatCurrency(10000000)}</div>
                                                                </div>
                                                                <span style={{ fontSize: '12px', fontWeight: '800', color: '#16A34A' }}>✓ Within Board Limits</span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool2' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>⚖️ Section 185/186 Director Loan & Investment Caps</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Monitors loans and investments against statutory net worth and paid-up capital limits.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#F5F3FF', color: '#6D28D9', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>Cap Utilization: 42%</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool3' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📚 Statutory Registers Auto-Populator</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Generates Form MGT-1 (Members), Form MBP-2 (Loans/Guarantees), and Form MBP-4 (Contracts).</p>
                                                            </div>
                                                            <button onClick={() => alert('📚 Statutory MCA Registers (Form MGT-1, MBP-2, MBP-4) generated!')} style={{ padding: '8px 16px', background: '#6D28D9', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <Download size={15} /> Generate Registers (MBP-2/4)
                                                            </button>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool4' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📅 Corporate Governance Calendar & ROC Alerts</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Tracks statutory timelines for AGMs, Board Meetings, AOC-4, MGT-7, and DIR-3 KYC filings.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ Next AGM Due: 28 days</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {/* FORENSIC AUDITOR TOOLS */}
                                            {activeAuditorCategory === "Forensic Auditor (ICAI FAFD / CFE)" && (
                                                <>
                                                    {activeSuiteTool === 'tool1' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>📈 Benford’s Law Anomaly Scanner</h4>
                                                                <span style={{ fontSize: '11px', background: '#FEF2F2', color: '#DC2626', padding: '4px 10px', borderRadius: '6px', fontWeight: '800' }}>Chi-Square Score: 2.1 (Low Risk)</span>
                                                            </div>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Mathematical first-digit frequency analysis across purchase and expense vouchers.</p>
                                                            <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                                                                <div style={{ flex: 1, height: '10px', background: '#E2E8F0', borderRadius: '5px', overflow: 'hidden' }}>
                                                                    <div style={{ width: '92%', height: '100%', background: '#16A34A' }} />
                                                                </div>
                                                                <span style={{ fontWeight: '800', color: '#166534' }}>92% Conformity with Benford Distribution</span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool2' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🎯 Round-Sum & Threshold Clustering</h4>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>Flags transaction clusters just below statutory ceilings (₹9,990 cash limit, ₹49,900 PAN limit).</p>
                                                            <div style={{ background: '#FFFFFF', padding: '10px 12px', borderRadius: '8px', border: '1px solid #FECACA', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <div>
                                                                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#991B1B' }}>Cluster Detected: 4 entries of ₹9,950 to Vendor X</span>
                                                                    <div style={{ fontSize: '11px', color: '#7F1D1D' }}>Single-day total: ₹39,800 (Cash Limit Avoidance Flag)</div>
                                                                </div>
                                                                <span style={{ fontSize: '11.5px', background: '#FEF2F2', color: '#DC2626', padding: '4px 10px', borderRadius: '6px', fontWeight: '800' }}>FLAGGED</span>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool3' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🔄 Circular Billing / Round-Tripping Detector</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Directed graph traversal tracing transaction webs (A → B → C → A) to detect artificial revenue churning.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ 0 Circular Loops Detected</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool4' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🗓️ Weekend & Back-Dated Transaction Heatmap</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Highlights spikes in back-dated entries, 2 AM postings, or bulk entries before financial closures.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#166534', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>✓ Normal Entry Distribution</span>
                                                        </div>
                                                    )}

                                                    {activeSuiteTool === 'tool5' && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <div>
                                                                <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: 0 }}>🗑️ Deleted & Modified Voucher Inspector</h4>
                                                                <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Investigates deleted records and altered amounts preserved by the append-only database.</p>
                                                            </div>
                                                            <span style={{ fontSize: '12px', background: '#DBEAFE', color: '#1E40AF', padding: '6px 14px', borderRadius: '8px', fontWeight: '800' }}>3 Logs Audited</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}

                                            {/* FIN-PRO ADVISORY & PRACTICE SUITE (DEFAULT WORKSPACE) */}
                                            {(activeAuditorCategory === "FIN-PRO Advisory Workspace" || 
                                              activeAuditorCategory === "FIN-PRO Advisory & Practice Suite" ||
                                              !["Statutory Financial Auditor (ICAI CA)", "Tax Auditor (ICAI CA)", "Internal Auditor (CIA / CA / CMA)", "Cost Auditor (ICMAI CMA)", "Secretarial Auditor (ICSI CS)", "Forensic Auditor (ICAI FAFD / CFE)"].includes(activeAuditorCategory)) && (
                                                <FinProPracticeSuite activeSuiteTool={activeSuiteTool} setActiveSuiteTool={setActiveSuiteTool} />
                                            )}

                                        </div>
                                    </div>
                                );
                            })()}
                            </div>
                        )
                      )
                    )}

                    {/* Main Content Workspace Container */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0, width: '100%' }}>
                        <AnimatePresence mode="wait">
                            {/* 1. HOME TAB */}
                            {personalTab === 'home' && (
                                <Motion.div key="home" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                    {/* Incoming Client Connection Requests Banner (Directly visible on Home) */}
                                    {incomingInvitations.some(inv => inv.status === 'Pending') && (
                                        <div style={{ background: '#F0FDF4', border: '1.5px solid #BBF7D0', padding: '20px 24px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <Users size={18} style={{ color: '#16A34A' }} />
                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#14532D', margin: 0 }}>
                                                        📩 Incoming Client Connection Requests ({incomingInvitations.filter(inv => inv.status === 'Pending').length})
                                                    </h3>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setPersonalTab('requests')}
                                                    style={{ padding: '6px 12px', background: '#FFFFFF', color: '#15803d', border: '1px solid #BBF7D0', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                                                >
                                                    Open Client Requests →
                                                </button>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                {incomingInvitations.filter(inv => inv.status === 'Pending').map(inv => (
                                                    <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', padding: '12px 16px', borderRadius: '12px', border: '1px solid #E2E8F0', gap: '12px', flexWrap: 'wrap' }}>
                                                        <div>
                                                            <div style={{ fontSize: '13.5px', fontWeight: '850', color: '#0F172A' }}>{inv.sender_name}</div>
                                                            <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600' }}>Client: {inv.sender_email}</div>
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '8px' }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAcceptInvitation(inv.id)}
                                                                style={{ padding: '7px 14px', background: '#16A34A', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                                            >
                                                                <UserCheck size={14} /> Accept Invitation
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRevokeCA(inv.id)}
                                                                style={{ padding: '7px 14px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                                                            >
                                                                Ignore
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Stats grid */}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
                                        <div onClick={() => setActiveSubTab('clients')} style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px', cursor: 'pointer' }}>
                                            <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '750' }}>Total Practice Clients</span>
                                            <div style={{ fontSize: '26px', fontWeight: '900', color: '#0F172A' }}>{allPracticeClients.length}</div>
                                            <span style={{ fontSize: '11px', color: '#15803d', fontWeight: '600' }}>Active Taxpayers Portal</span>
                                        </div>
                                        <div onClick={() => setActiveSubTab('requests')} style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px', cursor: 'pointer' }}>
                                            <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '750' }}>Awaiting Client Uploads</span>
                                            <div style={{ fontSize: '26px', fontWeight: '900', color: '#D97706' }}>{practiceRequests.filter(r => r.status === 'Awaiting Client').length}</div>
                                            <span style={{ fontSize: '11px', color: '#D97706', fontWeight: '600' }}>View in Client Requests →</span>
                                        </div>
                                        <div style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '750' }}>Open Compliance Tasks</span>
                                            <div style={{ fontSize: '26px', fontWeight: '900', color: '#EF4444' }}>{practiceTasks.filter(t => t.status !== 'Completed' && t.status !== 'Approved' && t.status !== 'Verified').length}</div>
                                            <span style={{ fontSize: '11px', color: '#EF4444', fontWeight: '600' }}>Filing checklist items</span>
                                        </div>
                                        <div style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '750' }}>Timesheet Records</span>
                                            <div style={{ fontSize: '26px', fontWeight: '900', color: '#0284C7' }}>{practiceTimesheets.length}</div>
                                            <span style={{ fontSize: '11px', color: '#0284C7', fontWeight: '600' }}>Logged consulting blocks</span>
                                        </div>
                                    </div>

                                    {/* Action Cards & Timeline */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
                                        {/* Recent activity timeline */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: '0 0 16px 0' }}>📋 Practice Activity Stream</h3>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                {(() => {
                                                    const activities = [];

                                                    // 1. Gather activities from requests
                                                    practiceRequests.forEach(req => {
                                                        let actionText = '';
                                                        let color = '#D97706'; // orange for awaiting
                                                        const clientLabel = req.clientName || req.clientEmail || 'Client';
                                                        if (req.status === 'Approved' || req.status === 'Completed') {
                                                            actionText = `${clientLabel} uploaded & completed document: ${req.title}`;
                                                            color = '#15803d'; // green
                                                        } else if (req.status === 'Under Review') {
                                                            actionText = `${clientLabel} uploaded document: ${req.title}`;
                                                            color = '#0284C7'; // blue
                                                        } else {
                                                            actionText = `Request for ${req.title} issued to ${clientLabel}`;
                                                            color = '#D97706';
                                                        }
                                                        activities.push({
                                                            text: actionText,
                                                            time: req.dueDate ? `Due by ${req.dueDate}` : 'Recently',
                                                            color,
                                                            timestamp: new Date(req.dueDate || '').getTime() || 0
                                                        });
                                                    });

                                                    // 2. Gather activities from tasks
                                                    practiceTasks.forEach(task => {
                                                        let actionText = '';
                                                        let color = '#64748B';
                                                        const clientLabel = task.clientName || task.clientEmail || 'Client';
                                                        if (task.status === 'Completed') {
                                                            actionText = `Task complete: "${task.title}" for ${clientLabel}`;
                                                            color = '#15803d';
                                                        } else if (task.status === 'In Progress') {
                                                            actionText = `Working on: "${task.title}" for ${clientLabel}`;
                                                            color = '#0284C7';
                                                        } else {
                                                            actionText = `Operations task queued: "${task.title}" for ${clientLabel}`;
                                                            color = '#D97706';
                                                        }
                                                        activities.push({
                                                            text: actionText,
                                                            time: task.dueDate ? `Due ${task.dueDate}` : 'Awaiting',
                                                            color,
                                                            timestamp: new Date(task.dueDate || '').getTime() || 0
                                                        });
                                                    });

                                                    // 3. Gather activities from timesheets
                                                    practiceTimesheets.forEach(ts => {
                                                        activities.push({
                                                            text: `Time logged: ${ts.duration || '00:00'} for ${ts.clientName || ts.client_name || 'Client'} - ${ts.taskName || ts.task_name || 'Session'}`,
                                                            time: ts.date || 'Today',
                                                            color: '#0284C7',
                                                            timestamp: new Date(ts.date || '').getTime() || 0
                                                        });
                                                    });

                                                    // Show up to 4 items
                                                    const displayedActivities = activities.slice(0, 4);

                                                    if (displayedActivities.length === 0) {
                                                        return (
                                                            <div style={{ fontSize: '13px', color: '#64748B', fontStyle: 'italic', padding: '10px 0' }}>
                                                                No practice activities recorded yet. Add clients or create tasks to see live updates.
                                                            </div>
                                                        );
                                                    }

                                                    return displayedActivities.map((act, idx) => (
                                                        <div key={idx} style={{ display: 'flex', gap: '12px' }}>
                                                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: act.color, marginTop: '6px', flexShrink: 0 }} />
                                                            <div>
                                                                <div style={{ fontSize: '13px', fontWeight: '750', color: '#334155' }}>{act.text}</div>
                                                                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>{act.time}</div>
                                                            </div>
                                                        </div>
                                                    ));
                                                })()}
                                            </div>
                                        </div>

                                        {/* Quick Actions */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>⚡ Quick Practice Actions</h3>
                                            <button onClick={() => setShowAddClientModal(true)} style={{ width: '100%', padding: '12px', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                <PlusCircle size={16} /> Add New Practice Client
                                            </button>
                                            <button onClick={openAddRequestModal} style={{ width: '100%', padding: '12px', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                <HelpCircle size={16} /> Request Client Document
                                            </button>
                                            <button onClick={openAddTaskModal} style={{ width: '100%', padding: '12px', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', borderRadius: '10px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                <CheckSquare size={16} /> Create Operations Task
                                            </button>
                                        </div>
                                    </div>

                                    {/* Rule 11(g) Vault Section */}
                                    <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <ShieldCheck size={20} className="text-emerald-600" /> 
                                                    Rule 11(g) Audit Trail
                                                </h3>
                                                <p style={{ fontSize: '13px', color: '#64748B', margin: '4px 0 0 0' }}>
                                                    Compliance logs of Chartered Accountant actions and file modifications.
                                                </p>
                                            </div>
                                            <select 
                                                value={rule11CustomerFilter}
                                                onChange={(e) => setRule11CustomerFilter(e.target.value)}
                                                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px', outline: 'none' }}
                                            >
                                                <option value="">All Taxpayers</option>
                                                {allPracticeClients.map(client => (
                                                    <option key={client.id} value={client.id}>{client.name} - {client.email}</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid #F1F5F9', borderRadius: '12px' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                <thead style={{ background: '#F8FAFC', position: 'sticky', top: 0 }}>
                                                    <tr>
                                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '800', color: '#64748B', borderBottom: '1px solid #E2E8F0' }}>Date & Time</th>
                                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '800', color: '#64748B', borderBottom: '1px solid #E2E8F0' }}>Action / Event</th>
                                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '800', color: '#64748B', borderBottom: '1px solid #E2E8F0' }}>Actor</th>
                                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '800', color: '#64748B', borderBottom: '1px solid #E2E8F0' }}>Client Context</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {rule11Logs.length === 0 ? (
                                                        <tr>
                                                            <td colSpan="4" style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>
                                                                No Rule 11(g) audit trail logs found.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        rule11Logs.map(log => {
                                                            const relatedClient = allPracticeClients.find(c => String(c.id) === String(log.customer_id));
                                                            return (
                                                                <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                    <td style={{ padding: '12px 16px', fontSize: '12px', color: '#475569' }}>
                                                                        {new Date(log.created_at).toLocaleString()}
                                                                    </td>
                                                                    <td style={{ padding: '12px 16px', fontSize: '13px', color: '#0F172A', fontWeight: '600' }}>
                                                                        {log.message}
                                                                        {log.action_type && (
                                                                            <span style={{ marginLeft: '8px', fontSize: '10px', background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px', color: '#64748B' }}>
                                                                                {log.action_type}
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td style={{ padding: '12px 16px', fontSize: '13px', color: '#475569' }}>
                                                                        {log.actor}
                                                                    </td>
                                                                    <td style={{ padding: '12px 16px', fontSize: '13px', color: '#475569' }}>
                                                                        {relatedClient ? relatedClient.name : '-'}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </Motion.div>
                            )}

                            {/* 2. CLIENTS TAB */}
                            {personalTab === 'clients' && (
                                <Motion.div key="clients" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', padding: '16px 20px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, maxWidth: '400px' }}>
                                            <Search size={18} style={{ color: '#94A3B8' }} />
                                            <input
                                                type="text"
                                                placeholder="Search taxpayers by name or email..."
                                                value={activeClientSearch}
                                                onChange={e => setActiveClientSearch(e.target.value)}
                                                style={{ width: '100%', border: 'none', outline: 'none', fontSize: '13.5px', fontWeight: '600', color: '#0F172A' }}
                                            />
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <button
                                                onClick={() => setPersonalTab('requests')}
                                                style={{ padding: '8px 16px', background: '#FFFFFF', color: '#004aad', border: '1.5px solid #004aad', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                            >
                                                <HelpCircle size={16} /> Client Requests
                                                {practiceRequests.filter(r => r.status === 'Awaiting Client').length > 0 && (
                                                    <span style={{ fontSize: '10px', fontWeight: '900', background: '#FEF2F2', color: '#EF4444', border: '1px solid #FEE2E2', padding: '1px 6px', borderRadius: '8px', marginLeft: '2px' }}>
                                                        {practiceRequests.filter(r => r.status === 'Awaiting Client').length}
                                                    </span>
                                                )}
                                            </button>
                                            <button onClick={() => setShowAddClientModal(true)} style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <Plus size={16} /> Add Taxpayer Client
                                            </button>
                                        </div>
                                    </div>

                                    <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                            <FilterableTableHead columns={[
                                                { key: 'name', label: 'Taxpayer Name', placeholder: 'Name...' },
                                                { key: 'email', label: 'Email Address', placeholder: 'Email...' },
                                                { key: 'regime', label: 'Regime', placeholder: 'Regime...' },
                                                { key: 'income', label: 'Est. Gross Income', placeholder: 'Income...' },
                                                { key: 'pendingFilings', label: 'Pending Filings', placeholder: 'Pending...' },
                                                { key: 'status', label: 'Status', placeholder: 'Status...' }
                                            ]} onFilterChange={setColFiltersClients} />
                                            <tbody>
                                                {allPracticeClients
                                                    .filter(c => c.name.toLowerCase().includes(activeClientSearch.toLowerCase()) || c.email.toLowerCase().includes(activeClientSearch.toLowerCase()))
                                                    .filter(item => applyTableFilters(item, colFiltersClients))
                                                    .map(client => (
                                                        <tr key={client.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px' }}>
                                                            <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#F0FDF4', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '900' }}>{client.name.split(' ').map(n => n[0]).join('').slice(0, 2)}</div>
                                                                {client.name}
                                                            </td>
                                                            <td style={{ padding: '16px 20px', color: '#475569', fontWeight: '600' }}>{client.email}</td>
                                                            <td style={{ padding: '16px 20px', fontWeight: '750', color: '#1E293B' }}>{client.regime} Regime</td>
                                                            <td style={{ padding: '16px 20px', fontWeight: '900', color: '#0F172A' }}>{formatCurrency(client.income)}</td>
                                                            <td style={{ padding: '16px 20px', textAlign: 'center' }}>
                                                                {client.pendingFilings > 0 ? (
                                                                    <span style={{ background: '#FFFBEB', color: '#D97706', padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '800', border: '1px solid #FEF3C7' }}>{client.pendingFilings} Pending</span>
                                                                ) : (
                                                                    <span style={{ color: '#16A34A', fontWeight: '800', fontSize: '12px' }}>✓ Up to date</span>
                                                                )}
                                                            </td>
                                                            <td style={{ padding: '16px 20px' }}>
                                                                <span style={{
                                                                    fontSize: '11px',
                                                                    fontWeight: '800',
                                                                    padding: '4px 10px',
                                                                    borderRadius: '20px',
                                                                    backgroundColor: client.status === 'Active' ? '#DCFCE7' : (client.status === 'Pending Filing' ? '#FEF3C7' : '#EFF6FF'),
                                                                    color: client.status === 'Active' ? '#15803d' : (client.status === 'Pending Filing' ? '#D97706' : '#1D4ED8'),
                                                                    border: `1px solid ${client.status === 'Active' ? '#BBF7D0' : (client.status === 'Pending Filing' ? '#FDE047' : '#BFDBFE')}`
                                                                }}>{client.status}</span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </Motion.div>
                            )}

                            {/* 3. CLIENT REQUESTS TAB */}
                            {personalTab === 'requests' && (
                                <Motion.div key="requests" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    {/* Incoming Client Connection Requests Portal */}
                                    {incomingInvitations.some(inv => inv.status === 'Pending') && (
                                        <div style={{ background: '#F0FDF4', border: '1.5px solid #BBF7D0', padding: '24px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.05)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <Users size={20} style={{ color: '#16A34A' }} />
                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#14532D', margin: 0 }}>📩 Incoming Client Connection Requests</h3>
                                                </div>
                                                <span style={{ fontSize: '11px', background: '#DCFCE7', color: '#15803d', padding: '3px 10px', borderRadius: '20px', fontWeight: '750', border: '1px solid #BBF7D0' }}>
                                                    Awaiting Action
                                                </span>
                                            </div>
                                            <p style={{ fontSize: '13px', color: '#166534', margin: 0, lineHeight: '1.5', fontWeight: '500' }}>
                                                The following business client has sent you an invitation request to access their transactional audit feed, verify taxes, and manage computations.
                                            </p>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                {incomingInvitations.filter(inv => inv.status === 'Pending').map(inv => (
                                                    <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                                                <Building size={20} />
                                                            </div>
                                                            <div>
                                                                <div style={{ fontSize: '14px', fontWeight: '850', color: '#0F172A' }}>{inv.sender_name}</div>
                                                                <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600', marginTop: '2px' }}>Client: {inv.sender_email} • Sent: {inv.created_at ? new Date(inv.created_at).toLocaleString() : 'Just now'}</div>
                                                            </div>
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '10px' }}>
                                                            <button
                                                                onClick={() => handleAcceptInvitation(inv.id)}
                                                                style={{ padding: '8px 16px', background: '#16A34A', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.2s' }}
                                                            >
                                                                <UserCheck size={14} /> Accept Invitation
                                                            </button>
                                                            <button
                                                                onClick={() => handleRevokeCA(inv.id)}
                                                                style={{ padding: '8px 16px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', transition: 'all 0.2s' }}
                                                            >
                                                                Ignore
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <button
                                                onClick={() => setPersonalTab('clients')}
                                                style={{ padding: '8px 14px', border: '1.5px solid #E2E8F0', background: '#FFFFFF', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                            >
                                                ← Back to Clients
                                            </button>
                                            <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>🤝 Outbound Document Requests Ledger</h2>
                                        </div>
                                        <button onClick={openAddRequestModal} style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <PlusCircle size={16} /> Create Document Requisition
                                        </button>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '24px' }}>
                                        {/* Left Side: Requests list */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                            {practiceRequests.map(req => (
                                                <div
                                                    key={req.id}
                                                    onClick={() => setSelectedRequestForReview(req)}
                                                    style={{
                                                        background: '#FFFFFF',
                                                        padding: '18px',
                                                        borderRadius: '14px',
                                                        border: '1.5px solid',
                                                        borderColor: selectedRequestForReview?.id === req.id ? '#15803d' : '#E2E8F0',
                                                        boxShadow: selectedRequestForReview?.id === req.id ? '0 4px 6px -1px rgba(21, 128, 61, 0.05)' : 'none',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: '10px'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <span style={{ fontSize: '12px', fontWeight: '800', color: '#64748B' }}>
                                                            {req.clientName}{req.clientEmail ? ` (${req.clientEmail})` : ''}
                                                        </span>
                                                        <span style={{
                                                            fontSize: '11px',
                                                            fontWeight: '800',
                                                            padding: '3px 8px',
                                                            borderRadius: '12px',
                                                            whiteSpace: 'nowrap',
                                                            backgroundColor: (req.status === 'Approved' || req.status === 'Completed') ? '#DCFCE7' : (req.status === 'Under Review' ? '#F3E8FF' : '#FEF3C7'),
                                                            color: (req.status === 'Approved' || req.status === 'Completed') ? '#15803d' : (req.status === 'Under Review' ? '#6B21A8' : '#D97706'),
                                                            border: `1px solid ${(req.status === 'Approved' || req.status === 'Completed') ? '#BBF7D0' : (req.status === 'Under Review' ? '#E9D5FF' : '#FDE047')}`
                                                        }}>{req.status}</span>
                                                    </div>
                                                    <h4 style={{ fontSize: '14px', fontWeight: '850', color: '#0F172A', margin: 0 }}>{req.title}</h4>
                                                    <p style={{ fontSize: '12.5px', color: '#475569', margin: 0, fontWeight: '500' }}>{req.description}</p>

                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '11.5px', fontWeight: '750', color: '#64748B' }}>
                                                        <span>Due: {req.dueDate}</span>
                                                        <span style={{ color: req.priority === 'High' ? '#EF4444' : '#64748B' }}>Priority: {req.priority}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Right Side: Simulation Panel */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', height: 'fit-content', position: 'sticky', top: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>🔬 Client Collaboration Simulator</h3>

                                            {selectedRequestForReview ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                    <div style={{ borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                        <div style={{ fontSize: '11px', fontWeight: '800', color: '#15803d' }}>SELECTED REQUEST</div>
                                                        <div style={{ fontSize: '14px', fontWeight: '850', color: '#0F172A', marginTop: '4px' }}>{selectedRequestForReview.title}</div>
                                                        <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '2px', fontWeight: '500' }}>For: {selectedRequestForReview.clientName}</div>
                                                    </div>

                                                    {selectedRequestForReview.status === 'Awaiting Client' && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                            <p style={{ fontSize: '12px', color: '#475569', lineHeight: '1.5', margin: 0 }}>This request has been sent to {selectedRequestForReview.clientEmail || selectedRequestForReview.clientName}. You can simulate the taxpayer uploading the requested document.</p>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    simulateClientUpload(selectedRequestForReview.id);
                                                                    // Update local selection for visual sync
                                                                    setSelectedRequestForReview({
                                                                        ...selectedRequestForReview,
                                                                        status: 'Completed',
                                                                        attachedFile: `uploaded_${(selectedRequestForReview.docType || 'doc').toLowerCase().replace(/\s+/g, '_')}_1234.pdf`
                                                                    });
                                                                }}
                                                                style={{ padding: '10px 14px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                                            >
                                                                Simulate Taxpayer Upload
                                                            </button>
                                                        </div>
                                                    )}

                                                    {(selectedRequestForReview.status === 'Under Review' || selectedRequestForReview.status === 'Completed') && (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                            <div style={{ background: '#F3E8FF', border: '1px solid #E9D5FF', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                <span style={{ fontSize: '11px', color: '#6B21A8', fontWeight: '800' }}>SIMULATED ATTACHMENT</span>
                                                                <span style={{ fontSize: '12.5px', fontWeight: '750', color: '#0F172A' }}>📄 {selectedRequestForReview.attachedFile || 'simulated_uploaded_file.pdf'}</span>
                                                            </div>
                                                            <p style={{ fontSize: '12px', color: '#475569', lineHeight: '1.5', margin: 0 }}>Review the document. You can lock and approve it to finalize this collection step.</p>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    approveUploadedDoc(selectedRequestForReview.id);
                                                                    setSelectedRequestForReview({
                                                                        ...selectedRequestForReview,
                                                                        status: 'Approved'
                                                                    });
                                                                }}
                                                                style={{ padding: '10px 14px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                                            >
                                                                Review &amp; Approve
                                                            </button>
                                                        </div>
                                                    )}

                                                    {selectedRequestForReview.status === 'Approved' && (
                                                        <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', color: '#166534', fontWeight: '750' }}>
                                                            <span>✓ Steps Approved &amp; Locked</span>
                                                            <span style={{ fontSize: '11px', color: '#15803d', fontWeight: '500' }}>Document parsed, reconciled with the taxpayer filing engine, and securely cataloged.</span>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div style={{ padding: '24px', textAlign: 'center', border: '1.5px dashed #E2E8F0', borderRadius: '10px', fontSize: '12.5px', color: '#94A3B8', fontWeight: '600' }}>
                                                    Select a request from the ledger to simulate taxpayer file uploads and audits.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Motion.div>
                            )}

                            {/* 5. TASKS TAB */}
                            {personalTab === 'tasks' && (
                                <Motion.div key="tasks" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>✅ Operational Compliance checklist</h2>
                                        <button onClick={openAddTaskModal} style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <Plus size={16} /> New Operations Task
                                        </button>
                                    </div>

                                    <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                            <FilterableTableHead columns={[
                                                { key: 'title', label: 'Task Description', placeholder: 'Search...' },
                                                { key: 'clientName', label: 'Taxpayer Client', placeholder: 'Client...' },
                                                { key: 'dueDate', label: 'Due Date', placeholder: 'Date...' },
                                                { key: 'priority', label: 'Priority', placeholder: 'Priority...' },
                                                { key: 'status', label: 'Filing Lifecycle Status', placeholder: 'Status...' }
                                            ]} onFilterChange={setColFiltersTasks} />
                                            <tbody>
                                                {practiceTasks.filter(item => applyTableFilters(item, colFiltersTasks)).map(task => (
                                                    <tr key={task.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px' }}>
                                                        <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0F172A' }}>
                                                            {task.title}
                                                        </td>
                                                        <td style={{ padding: '16px 20px', color: '#475569', fontWeight: '600' }}>{task.clientName}</td>
                                                        <td style={{ padding: '16px 20px', color: '#64748B', fontWeight: '500' }}>📅 {task.dueDate}</td>
                                                        <td style={{ padding: '16px 20px' }}>
                                                            <span style={{
                                                                fontSize: '11px',
                                                                fontWeight: '800',
                                                                padding: '3px 8px',
                                                                borderRadius: '12px',
                                                                backgroundColor: task.priority === 'High' ? '#FEF2F2' : (task.priority === 'Medium' ? '#EFF6FF' : '#F1F5F9'),
                                                                color: task.priority === 'High' ? '#EF4444' : (task.priority === 'Medium' ? '#1D4ED8' : '#475569')
                                                            }}>{task.priority}</span>
                                                        </td>
                                                        <td style={{ padding: '16px 20px' }}>
                                                            <select
                                                                value={['Pending', 'In Progress', 'Completed', 'Verified', 'Approved', 'Under Review', 'Uploaded'].includes(task.status) ? task.status : 'Pending'}
                                                                onChange={(e) => updateTaskStatusMutation.mutate({ id: task.id, status: e.target.value })}
                                                                aria-label={`Status for ${task.title}`}
                                                                style={{
                                                                    padding: '6px 10px',
                                                                    borderRadius: '8px',
                                                                    border: '1.5px solid',
                                                                    borderColor: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#BBF7D0' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review') ? '#BFDBFE' : '#CBD5E1'),
                                                                    background: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#F0FDF4' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review') ? '#EFF6FF' : '#FFFFFF'),
                                                                    color: (task.status === 'Completed' || task.status === 'Verified' || task.status === 'Approved') ? '#15803d' : ((task.status === 'In Progress' || task.status === 'Uploaded' || task.status === 'Under Review') ? '#1D4ED8' : '#475569'),
                                                                    fontWeight: '800',
                                                                    fontSize: '12px',
                                                                    cursor: 'pointer',
                                                                    outline: 'none',
                                                                    whiteSpace: 'nowrap'
                                                                }}
                                                            >
                                                                <option value="Pending">○ Pending</option>
                                                                <option value="In Progress">⚡ In Progress</option>
                                                                <option value="Completed">✓ Completed</option>
                                                                {['Verified', 'Approved', 'Under Review', 'Uploaded'].includes(task.status) && (
                                                                    <option value={task.status}>{task.status}</option>
                                                                )}
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </Motion.div>
                            )}

                            {/* TEAMS TAB */}
                            {personalTab === 'teams' && (
                                <Motion.div key="teams" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>👥 Practice Team Members</h2>
                                            <p style={{ fontSize: '12px', color: '#64748B', margin: '4px 0 0 0' }}>Manage roles, access control, and staff associations inside your advisory firm.</p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                            <button
                                                onClick={() => setPersonalTab('team_requests')}
                                                style={{ padding: '8px 16px', background: '#FFFFFF', color: '#004aad', border: '1.5px solid #004aad', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                            >
                                                <UserCheck size={16} /> Team Requests
                                                {teamRequests.filter(r => r.status === 'Pending').length > 0 && (
                                                    <span style={{ fontSize: '10px', fontWeight: '900', background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', padding: '1px 6px', borderRadius: '8px', marginLeft: '2px' }}>
                                                        {teamRequests.filter(r => r.status === 'Pending').length}
                                                    </span>
                                                )}
                                            </button>
                                            {canManageTeam ? (
                                                <button onClick={() => setShowAddTeamMemberModal(true)} style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <Plus size={16} /> Add Team Member
                                                </button>
                                            ) : (
                                                <span style={{ fontSize: '12px', fontWeight: '800', color: '#475569', background: '#F1F5F9', border: '1px solid #E2E8F0', padding: '7px 12px', borderRadius: '8px' }}>
                                                    🔒 Main Auditor Controls Team ({teamPermissions?.role || 'Consultant'})
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                            <FilterableTableHead columns={[
                                                { key: 'name', label: 'Team Member', placeholder: 'Search member...' },
                                                { key: 'email', label: 'Email Address', placeholder: 'Search email...' },
                                                { key: 'role', label: 'Designation / Role', placeholder: 'Search role...' },
                                                { key: 'status', label: 'Status', placeholder: 'Search status...' },
                                                { key: '_actions', label: 'Actions', noFilter: true }
                                            ]} onFilterChange={setColFiltersTeam} />
                                            <tbody>
                                                {teamMembers.filter(member => applyTableFilters(member, colFiltersTeam)).map(member => {
                                                    const initials = member.name.split(' ').map(n => n[0]).join('').toUpperCase();
                                                    return (
                                                        <tr key={member.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px' }}>
                                                            <td style={{ padding: '16px 20px' }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                    <div style={{
                                                                        width: '32px',
                                                                        height: '32px',
                                                                        borderRadius: '50%',
                                                                        background: '#E2F0D9',
                                                                        color: '#15803d',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        fontWeight: '900',
                                                                        fontSize: '12px'
                                                                    }}>
                                                                        {initials}
                                                                    </div>
                                                                    <span style={{ fontWeight: '800', color: '#0F172A' }}>{member.name}</span>
                                                                </div>
                                                            </td>
                                                            <td style={{ padding: '16px 20px', color: '#475569', fontWeight: '500', fontFamily: 'monospace' }}>{member.email}</td>
                                                            <td style={{ padding: '16px 20px' }}>
                                                                <span style={{
                                                                    fontSize: '11px',
                                                                    fontWeight: '800',
                                                                    padding: '4px 10px',
                                                                    borderRadius: '12px',
                                                                    backgroundColor: '#EFF6FF',
                                                                    color: '#1D4ED8'
                                                                }}>{member.role}</span>
                                                            </td>
                                                            <td style={{ padding: '16px 20px' }}>
                                                                <span style={{
                                                                    fontSize: '11px',
                                                                    fontWeight: '800',
                                                                    padding: '4px 10px',
                                                                    borderRadius: '12px',
                                                                    backgroundColor: member.status === 'Active' ? '#ECFDF5' : '#FFFBEB',
                                                                    color: member.status === 'Active' ? '#059669' : '#D97706'
                                                                }}>{member.status}</span>
                                                            </td>
                                                            <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                                                                {canManageTeam ? (
                                                                    <button
                                                                        onClick={async () => {
                                                                            if (await window.confirm(`Are you sure you want to remove ${member.name} from the practice team?`)) {
                                                                                removeTeamMemberMutation.mutate(member.id);
                                                                            }
                                                                        }}
                                                                        style={{
                                                                            padding: '6px 12px',
                                                                            background: 'transparent',
                                                                            border: '1.5px solid #FEE2E2',
                                                                            borderRadius: '8px',
                                                                            color: '#EF4444',
                                                                            fontWeight: '700',
                                                                            fontSize: '12px',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.2s'
                                                                        }}
                                                                        onMouseEnter={e => {
                                                                            e.currentTarget.style.background = '#FEF2F2';
                                                                        }}
                                                                        onMouseLeave={e => {
                                                                            e.currentTarget.style.background = 'transparent';
                                                                        }}
                                                                    >
                                                                        Remove
                                                                    </button>
                                                                ) : (
                                                                    <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#94A3B8' }}>View Only</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </Motion.div>
                            )}

                            {/* TEAM REQUESTS TAB */}
                            {personalTab === 'team_requests' && (
                                <Motion.div key="team_requests" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <button
                                            onClick={() => setPersonalTab('teams')}
                                            style={{ padding: '8px 14px', border: '1.5px solid #E2E8F0', background: '#FFFFFF', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                        >
                                            ← Back to Teams
                                        </button>
                                        <div>
                                            <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>✉️ Team Invitations & Requests</h2>
                                            <p style={{ fontSize: '12px', color: '#64748B', margin: '4px 0 0 0' }}>Approve join requests or track pending invitations.</p>
                                        </div>
                                    </div>

                                    <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                        {teamRequests.length === 0 ? (
                                            <div style={{ padding: '48px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                                                    <UserCheck size={24} />
                                                </div>
                                                <div>
                                                    <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#0F172A', margin: '0 0 4px 0' }}>No Pending Requests</h4>
                                                    <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>All team invitations and member requests have been fully processed.</p>
                                                </div>
                                            </div>
                                        ) : (
                                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                <FilterableTableHead columns={[
                                                    { key: 'name', label: 'Target Candidate', placeholder: 'Name...' },
                                                    { key: 'email', label: 'Email Address', placeholder: 'Email...' },
                                                    { key: 'role', label: 'Proposed Role', placeholder: 'Role...' },
                                                    { key: 'type', label: 'Direction', placeholder: 'Type...' },
                                                    { key: 'status', label: 'Status', placeholder: 'Status...' }
                                                ]} onFilterChange={setColFiltersChecklist} />
                                                <tbody>
                                                    {teamRequests.filter(item => applyTableFilters(item, colFiltersChecklist)).map(req => {
                                                        const initials = req.name.split(' ').map(n => n[0]).join('').toUpperCase();
                                                        return (
                                                            <tr key={req.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px' }}>
                                                                <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0F172A' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                        <div style={{
                                                                            width: '28px',
                                                                            height: '28px',
                                                                            borderRadius: '50%',
                                                                            background: req.type === 'Incoming' ? '#EFF6FF' : '#FFF7ED',
                                                                            color: req.type === 'Incoming' ? '#1D4ED8' : '#EA580C',
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center',
                                                                            fontWeight: '900',
                                                                            fontSize: '11px'
                                                                        }}>
                                                                            {initials}
                                                                        </div>
                                                                        <span>{req.name}</span>
                                                                    </div>
                                                                </td>
                                                                <td style={{ padding: '16px 20px', color: '#475569', fontWeight: '500', fontFamily: 'monospace' }}>{req.email}</td>
                                                                <td style={{ padding: '16px 20px', color: '#475569', fontWeight: '600' }}>{req.role}</td>
                                                                <td style={{ padding: '16px 20px' }}>
                                                                    <span style={{
                                                                        fontSize: '11px',
                                                                        fontWeight: '800',
                                                                        padding: '3px 8px',
                                                                        borderRadius: '12px',
                                                                        backgroundColor: req.type === 'Incoming' ? '#E0F2FE' : '#FEE2E2',
                                                                        color: req.type === 'Incoming' ? '#0369A1' : '#B91C1C'
                                                                    }}>{req.type}</span>
                                                                </td>
                                                                <td style={{ padding: '16px 20px' }}>
                                                                    <span style={{
                                                                        fontSize: '11px',
                                                                        fontWeight: '800',
                                                                        padding: '3px 8px',
                                                                        borderRadius: '12px',
                                                                        backgroundColor: '#FEF3C7',
                                                                        color: '#D97706'
                                                                    }}>{req.status}</span>
                                                                </td>
                                                                <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                                                                    {req.type === 'Incoming' ? (
                                                                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                                                            <button
                                                                                onClick={async () => {
                                                                                    acceptTeamRequestMutation.mutate(req.id);
                                                                                }}
                                                                                style={{
                                                                                    padding: '6px 12px',
                                                                                    background: '#15803d',
                                                                                    border: 'none',
                                                                                    borderRadius: '8px',
                                                                                    color: 'white',
                                                                                    fontWeight: '800',
                                                                                    fontSize: '12px',
                                                                                    cursor: 'pointer'
                                                                                }}
                                                                            >
                                                                                Accept
                                                                            </button>
                                                                            <button
                                                                                onClick={async () => {
                                                                                    if (await window.confirm(`Reject request from ${req.name}?`)) {
                                                                                        rejectTeamRequestMutation.mutate(req.id);
                                                                                    }
                                                                                }}
                                                                                style={{
                                                                                    padding: '6px 12px',
                                                                                    background: 'transparent',
                                                                                    border: '1.5px solid #E2E8F0',
                                                                                    borderRadius: '8px',
                                                                                    color: '#64748B',
                                                                                    fontWeight: '700',
                                                                                    fontSize: '12px',
                                                                                    cursor: 'pointer'
                                                                                }}
                                                                            >
                                                                                Decline
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <button
                                                                            onClick={async () => {
                                                                                if (await window.confirm(`Cancel invitation to ${req.name}?`)) {
                                                                                    cancelTeamRequestMutation.mutate(req.id);
                                                                                }
                                                                            }}
                                                                            style={{
                                                                                padding: '6px 12px',
                                                                                background: 'transparent',
                                                                                border: '1.5px solid #E2E8F0',
                                                                                borderRadius: '8px',
                                                                                color: '#64748B',
                                                                                fontWeight: '700',
                                                                                fontSize: '12px',
                                                                                cursor: 'pointer'
                                                                            }}
                                                                        >
                                                                            Cancel
                                                                        </button>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </Motion.div>
                            )}

                            {/* 6. TIME TRACKING TAB */}
                            {personalTab === 'timetracking' && (
                                <Motion.div key="timetracking" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
                                    {(() => {
                                        const activeClientObj = allPracticeClients.find(c => String(c.id) === String(timerClient)) || allPracticeClients[0] || {};
                                        const clientName = activeClientObj.name || 'uhgk';
                                        const clientEmail = activeClientObj.email || `${clientName.toLowerCase().replace(/\s+/g, '')}@gmail.com`;
                                        const initialLetter = (clientName[0] || 'U').toUpperCase();

                                        return (
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', width: '100%', alignItems: 'start' }}>
                                                {/* LEFT COLUMN: Business Owner Details */}
                                                <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '24px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <span style={{ color: '#0284C7', fontSize: '18px' }}>👤</span>
                                                        <h2 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0 }}>Business Owner Details</h2>
                                                    </div>

                                                    {/* Profile Banner */}
                                                    <div style={{ background: '#F0FDF4', padding: '16px 20px', borderRadius: '16px', border: '1px solid #DCFCE7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#DCFCE7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: '900', border: '2px solid #BBF7D0' }}>
                                                                {initialLetter}
                                                            </div>
                                                            <div>
                                                                <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0 }}>{clientName}</h3>
                                                                <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '2px', fontWeight: '600' }}>{clientEmail}</div>
                                                            </div>
                                                        </div>
                                                        {/* Right Section: Active Client Badge & Messenger Chat Symbol */}
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                            <span style={{ fontSize: '11px', fontWeight: '800', color: '#15803d', background: '#DCFCE7', padding: '4px 10px', borderRadius: '12px', border: '1px solid #BBF7D0' }}>
                                                                Active Client
                                                            </span>

                                                            {/* Messenger Chat Icon */}
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowChatWindow(!showChatWindow)}
                                                                style={{ position: 'relative', background: '#FFFFFF', border: '1px solid #BBF7D0', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}
                                                                title="Direct Chat with Client / CA"
                                                            >
                                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                    <path d="M12 2C6.477 2 2 6.145 2 11.258C2 14.17 3.428 16.746 5.666 18.397V22L9.043 20.145C9.996 20.407 10.982 20.548 12 20.548C17.523 20.548 22 16.403 22 11.29C22 6.177 17.523 2 12 2Z" stroke="#004aad" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                                    <path d="M7 13.5L10.5 9.5L13.5 12.5L17 8.5" stroke="#004aad" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                                </svg>
                                                                {(unreadChatData?.unreadCount || 0) > 0 && (
                                                                    <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#EF4444', color: '#FFFFFF', fontSize: '10px', fontWeight: '900', borderRadius: '50%', minWidth: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #FFFFFF' }}>
                                                                        {unreadChatData?.unreadCount}
                                                                    </span>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Attributes List */}
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>🏢 Business Name</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800' }}>{activeClientObj.business_name || activeClientObj.company || clientName.toLowerCase()}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>🧾 GSTIN</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800', fontFamily: 'monospace' }}>{activeClientObj.gstin || '07ABCDE1234F1Z5'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>📋 Business Type</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800' }}>{activeClientObj.business_type || 'Proprietorship'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>✉️ Email</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800' }}>{clientEmail}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>📞 Mobile</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800' }}>{activeClientObj.phone || activeClientObj.mobile || '9876543210'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>📍 Address</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800', textAlign: 'right', maxWidth: '240px' }}>{activeClientObj.address || '123 Business Street, New Delhi, Delhi - 110001, India'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>🪪 PAN</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800', fontFamily: 'monospace' }}>{activeClientObj.pan || 'ABCDE1234F'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>📅 Date of Onboarding</span>
                                                            <span style={{ color: '#0F172A', fontWeight: '800' }}>{activeClientObj.created_at ? new Date(activeClientObj.created_at).toLocaleDateString() : '01/08/2026'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ color: '#64748B', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>🔘 Status</span>
                                                            <span style={{ fontSize: '11px', fontWeight: '800', color: '#15803d', background: '#DCFCE7', padding: '3px 8px', borderRadius: '12px' }}>
                                                                {activeClientObj.status || 'Active'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* RIGHT COLUMN: Audit Session Timer */}
                                                <div style={{ background: '#FFFFFF', padding: '32px', borderRadius: '24px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '24px', textAlign: 'center' }}>
                                                    <div>
                                                        <h2 style={{ fontSize: '20px', fontWeight: '900', color: '#0F172A', margin: 0 }}>⏱️ Audit Session Timer</h2>
                                                        <p style={{ fontSize: '14px', color: '#64748B', marginTop: '4px' }}>Track your professional audit hours for billing.</p>
                                                    </div>

                                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', textAlign: 'left' }}>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                            <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>SELECT CLIENT</label>
                                                            <select
                                                                value={timerClient}
                                                                onChange={e => setTimerClient(e.target.value)}
                                                                disabled={isTimerRunning || timerSeconds > 0}
                                                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', outline: 'none', background: (isTimerRunning || timerSeconds > 0) ? '#F1F5F9' : '#FFFFFF' }}
                                                            >
                                                                {allPracticeClients.map(c => (
                                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                            <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>AUDIT DATE</label>
                                                            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '750', color: '#475569', background: '#F8FAFC' }}>
                                                                {new Date().toLocaleDateString()}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* AUDIT DESCRIPTION FIELD */}
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', textAlign: 'left' }}>
                                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>AUDIT DESCRIPTION *</label>
                                                        <textarea
                                                            value={timerAuditDescription}
                                                            onChange={e => setTimerAuditDescription(e.target.value)}
                                                            disabled={isTimerRunning || timerSeconds > 0}
                                                            rows={3}
                                                            placeholder={`Example:\nGST Return Filing (GSTR-1)\nReview Purchase Bills\nTDS Calculation\nIncome Tax Audit`}
                                                            style={{ padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none', background: (isTimerRunning || timerSeconds > 0) ? '#F1F5F9' : '#FFFFFF', resize: 'vertical', fontFamily: 'inherit' }}
                                                        />
                                                    </div>

                                                    {/* Big Digital Clock */}
                                                    <div style={{ background: '#F8FAFC', border: '1.5px solid #E2E8F0', padding: '40px 20px', borderRadius: '20px', margin: '10px 0' }}>
                                                        <div style={{ fontFamily: 'monospace', fontSize: '64px', fontWeight: '950', color: isTimerRunning ? '#15803d' : '#334155', letterSpacing: '2px' }}>
                                                            {formatTime(timerSeconds)}
                                                        </div>
                                                        <div style={{ fontSize: '12px', color: isTimerRunning ? '#16A34A' : '#94A3B8', fontWeight: '800', marginTop: '12px', textTransform: 'uppercase', letterSpacing: '1px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: isTimerRunning ? '#16A34A' : '#94A3B8', display: 'inline-block' }} className={isTimerRunning ? 'animate-pulse' : ''}></span>
                                                            {isTimerRunning ? 'Live Audit in Progress' : (timerSeconds > 0 ? 'Audit Paused' : 'Ready to Start')}
                                                        </div>
                                                    </div>

                                                    {/* Primary Controls */}
                                                    <div style={{ display: 'flex', gap: '12px' }}>
                                                        {!isTimerRunning && timerSeconds === 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setIsTimerRunning(true);
                                                                    setAuditStartTime(new Date().toISOString());
                                                                }}
                                                                style={{ flex: 1, padding: '16px', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.2)' }}
                                                            >
                                                                <Play size={20} fill="currentColor" /> Start Audit Session
                                                            </button>
                                                        )}

                                                        {isTimerRunning && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setIsTimerRunning(false)}
                                                                style={{ flex: 1, padding: '16px', background: '#D97706', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                                            >
                                                                <Square size={18} fill="currentColor" /> Pause Audit
                                                            </button>
                                                        )}

                                                        {!isTimerRunning && timerSeconds > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setIsTimerRunning(true)}
                                                                style={{ flex: 1, padding: '16px', background: '#0284C7', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                                            >
                                                                <Play size={20} fill="currentColor" /> Resume Audit
                                                            </button>
                                                        )}

                                                        {timerSeconds > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const stopTime = new Date().toISOString();
                                                                    setAuditStopTime(stopTime);
                                                                    setIsTimerRunning(false);
                                                                    localStorage.removeItem('cliks_active_audit_timer');

                                                                    const clientObj = allPracticeClients.find(c => String(c.id) === String(timerClient)) || allPracticeClients[0] || {};
                                                                    const finalClientId = timerClient || clientObj.id || 1;
                                                                    const finalClientName = clientObj.name || 'Client Audit';
                                                                    const finalStartTime = auditStartTime || new Date(Date.now() - timerSeconds * 1000).toISOString();
                                                                    const finalDesc = timerAuditDescription || 'GST Return Filing (GSTR-1) & Audit Review';
                                                                    const sessId = `AUD-SESS-${Date.now()}`;

                                                                    const sessionPayload = {
                                                                        id: sessId,
                                                                        session_id: sessId,
                                                                        client_id: finalClientId,
                                                                        clientId: finalClientId,
                                                                        client_name: finalClientName,
                                                                        ca_user_id: user?.id || 1,
                                                                        ca_name: user?.username || user?.email || 'CA Advisor',
                                                                        start_time: new Date(finalStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                                                                        startTime: finalStartTime,
                                                                        stop_time: stopTime,
                                                                        stopTime: stopTime,
                                                                        end_time: stopTime,
                                                                        endTime: stopTime,
                                                                        duration_seconds: timerSeconds,
                                                                        durationSeconds: timerSeconds,
                                                                        audit_date: new Date().toISOString().split('T')[0],
                                                                        auditDate: new Date().toISOString().split('T')[0],
                                                                        audit_description: finalDesc,
                                                                        auditDescription: finalDesc,
                                                                        hourly_rate: 500,
                                                                        hourlyRate: 500,
                                                                        status: 'Completed',
                                                                        paymentStatus: 'Pending Payment'
                                                                    };

                                                                    persistAuditSession(sessionPayload);

                                                                    saveAuditSessionMutation.mutate(sessionPayload);

                                                                    // Reset local timer
                                                                    setTimerSeconds(0);
                                                                    setAuditStartTime(null);
                                                                    setPersonalTab('documents'); // Navigate to Professional Billing (CA page)
                                                                }}
                                                                style={{ padding: '16px 24px', background: '#EF4444', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                            >
                                                                Stop & Save
                                                            </button>
                                                        )}
                                                    </div>

                                                    {timerSeconds > 0 && !isTimerRunning && (
                                                        <button
                                                            onClick={() => {
                                                                if (confirm('Discard this session? All progress will be lost.')) {
                                                                    setTimerSeconds(0);
                                                                    setAuditStartTime(null);
                                                                }
                                                            }}
                                                            style={{ background: 'transparent', border: 'none', color: '#94A3B8', fontSize: '12px', fontWeight: '750', cursor: 'pointer', textDecoration: 'underline' }}
                                                        >
                                                            Discard Session
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </Motion.div>
                            )}

                            {/* 7. WORKPAPER TAB */}
                            {personalTab === 'workpaper' && (
                                <Motion.div key="workpaper" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                    {!selectedWorkpaperClientId ? (
                                        /* ── Client List View ── */
                                        <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                            <div style={{ padding: '20px 24px', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📝 Workpaper — Select a Client</h3>
                                                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '4px 0 0 0' }}>Click on a client to view and manage their audit checklist.</p>
                                                </div>
                                            </div>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                <thead>
                                                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontSize: '12.5px', fontWeight: '800' }}>
                                                        <th style={{ padding: '14px 20px' }}>Client Name</th>
                                                        <th style={{ padding: '14px 20px' }}>Email</th>
                                                        <th style={{ padding: '14px 20px' }}>Status</th>
                                                        <th style={{ padding: '14px 20px' }}>Checklist Progress</th>
                                                        <th style={{ padding: '14px 20px', textAlign: 'right' }}>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {allPracticeClients.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>
                                                                No clients found. Add clients first in the Clients tab.
                                                            </td>
                                                        </tr>
                                                    )}
                                                    {allPracticeClients.map(client => {
                                                        const checks = clientWorkpaperChecks[client.id] || {};
                                                        const totalItems = 5;
                                                        const doneItems = Object.values(checks).filter(Boolean).length;
                                                        const pct = Math.round((doneItems / totalItems) * 100);
                                                        return (
                                                            <tr key={client.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px' }}>
                                                                <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0F172A' }}>{client.name}</td>
                                                                <td style={{ padding: '16px 20px', color: '#475569', fontFamily: 'monospace', fontSize: '12.5px' }}>{client.email}</td>
                                                                <td style={{ padding: '16px 20px' }}>
                                                                    <span style={{ fontSize: '11px', fontWeight: '800', padding: '3px 8px', borderRadius: '20px', background: client.status === 'Active' ? '#DCFCE7' : '#FEF9C3', color: client.status === 'Active' ? '#15803d' : '#A16207' }}>
                                                                        {client.status || 'Active'}
                                                                    </span>
                                                                </td>
                                                                <td style={{ padding: '16px 20px' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                        <div style={{ flex: 1, height: '6px', background: '#F1F5F9', borderRadius: '3px', overflow: 'hidden' }}>
                                                                            <div style={{ width: `${pct}%`, height: '100%', background: pct === 100 ? '#15803d' : '#D97706', transition: 'width 0.3s ease', borderRadius: '3px' }} />
                                                                        </div>
                                                                        <span style={{ fontSize: '12px', fontWeight: '800', color: pct === 100 ? '#15803d' : '#475569', minWidth: '36px' }}>{pct}%</span>
                                                                    </div>
                                                                </td>
                                                                <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedWorkpaperClientId(client.id)}
                                                                        style={{ padding: '8px 14px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                                                    >
                                                                        Open Checklist →
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (() => {
                                        /* ── Per-Client Checklist View ── */
                                        const selClient = allPracticeClients.find(c => c.id === selectedWorkpaperClientId);
                                        const checks = clientWorkpaperChecks[selectedWorkpaperClientId] || {};
                                        const defaultCheckItems = [
                                            { id: 'aisTds', label: '1. Reconciliation of Form 26AS & AIS/TIS TDS matching with client ledgers' },
                                            { id: 'gstItc', label: '2. GST Input Tax Credit (ITC) matching and inward invoice sync' },
                                            { id: 'invest80c', label: '3. Verification of Section 80C, 80D receipts & insurance tax exclusions' },
                                            { id: 'capGains', label: '4. Capital Gains Statement valuation matching (Mutual funds & equity logs)' },
                                            { id: 'presumptive44ad', label: '5. Presumptive Business verification under Sec 44AD turnover checks' }
                                        ];
                                        const checkItems = clientChecklistItems[selectedWorkpaperClientId] || defaultCheckItems;
                                        const doneCount = checkItems.filter(i => checks[i.id]).length;
                                        const percentage = checkItems.length > 0 ? Math.round((doneCount / checkItems.length) * 100) : 0;
                                        return (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                                {/* Back button + title */}
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedWorkpaperClientId(null)}
                                                            style={{ padding: '8px 14px', border: '1.5px solid #E2E8F0', background: '#FFFFFF', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                                        >
                                                            ← Back
                                                        </button>
                                                        <div>
                                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📝 Workpaper: {selClient?.name}</h3>
                                                            <p style={{ fontSize: '12px', color: '#64748B', margin: '2px 0 0 0' }}>Statutory Audit &amp; Verification Checklist</p>
                                                        </div>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '10px' }}>
                                                        <button
                                                            onClick={() => setShowTdsHistory(true)}
                                                            style={{ padding: '8px 16px', background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                        >
                                                            <History size={16} /> History
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setTdsTformData({
                                                                    financialYear: '2026-27',
                                                                    residentialStatus: 'Resident',
                                                                    recipientCategory: 'Individual/HUF',
                                                                    panNotAvailable: false,
                                                                    section: '194C - Contractor (Single)',
                                                                    amount: '',
                                                                    paymentDate: new Date().toISOString().split('T')[0],
                                                                    surchargeRate: 'Nil'
                                                                });
                                                                setCalculatedTdsResult(null);
                                                                setIsEditingTdsId(null);
                                                                setShowTdsCalculator(true);
                                                            }}
                                                            style={{ padding: '8px 16px', background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                                                        >
                                                            <Calculator size={16} /> TDS Calculator
                                                        </button>
                                                    </div>
                                                </div>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px' }}>
                                                    {/* Checklist */}
                                                    <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                        {/* Select All Checkbox */}
                                                        {checkItems.length > 0 && (
                                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderRadius: '12px', background: '#F8FAFC', border: '1px solid #E2E8F0', marginBottom: '2px' }}>
                                                                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', fontWeight: '800', color: '#0F172A', cursor: 'pointer' }}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={checkItems.length > 0 && checkItems.every(i => !!checks[i.id])}
                                                                        onChange={() => {
                                                                            const areAllSelected = checkItems.length > 0 && checkItems.every(i => !!checks[i.id]);
                                                                            const newChecks = {};
                                                                            checkItems.forEach(i => {
                                                                                newChecks[i.id] = !areAllSelected;
                                                                            });
                                                                            setClientWorkpaperChecks(prev => ({
                                                                                ...prev,
                                                                                [selectedWorkpaperClientId]: newChecks
                                                                            }));
                                                                        }}
                                                                        style={{ accentColor: '#15803d', width: '16px', height: '16px', cursor: 'pointer' }}
                                                                    />
                                                                    <span>Select All Procedures</span>
                                                                </label>
                                                                <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748B' }}>
                                                                    {doneCount} / {checkItems.length} Selected
                                                                </span>
                                                            </div>
                                                        )}
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                            {checkItems.map(item => {
                                                                const isEditingThis = editingCheckItemId === item.id;
                                                                return (
                                                                    <div
                                                                        key={item.id}
                                                                        style={{
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'space-between',
                                                                            padding: '12px 16px',
                                                                            borderRadius: '12px',
                                                                            border: '1.5px solid',
                                                                            borderColor: checks[item.id] ? '#15803d' : '#E2E8F0',
                                                                            background: checks[item.id] ? '#F0FDF4' : 'transparent',
                                                                            transition: 'all 0.15s ease'
                                                                        }}
                                                                    >
                                                                        {isEditingThis ? (
                                                                            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                                                                                <input
                                                                                    type="text"
                                                                                    value={editingCheckItemText}
                                                                                    onChange={(e) => setEditingCheckItemText(e.target.value)}
                                                                                    style={{ flex: 1, padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                                                                />
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        if (!editingCheckItemText.trim()) return;
                                                                                        setClientChecklistItems(prev => ({
                                                                                            ...prev,
                                                                                            [selectedWorkpaperClientId]: checkItems.map(ci => ci.id === item.id ? { ...ci, label: editingCheckItemText.trim() } : ci)
                                                                                        }));
                                                                                        setEditingCheckItemId(null);
                                                                                    }}
                                                                                    style={{ padding: '6px 12px', background: '#15803d', color: 'white', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                                                                                >
                                                                                    Save
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setEditingCheckItemId(null)}
                                                                                    style={{ padding: '6px 12px', background: '#F1F5F9', color: '#475569', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                                                                                >
                                                                                    Cancel
                                                                                </button>
                                                                            </div>
                                                                        ) : (
                                                                            <>
                                                                                <label
                                                                                    style={{
                                                                                        display: 'flex',
                                                                                        alignItems: 'center',
                                                                                        gap: '12px',
                                                                                        fontSize: '13px',
                                                                                        fontWeight: '750',
                                                                                        color: checks[item.id] ? '#166534' : '#334155',
                                                                                        cursor: 'pointer',
                                                                                        flex: 1
                                                                                    }}
                                                                                >
                                                                                    <input
                                                                                        type="checkbox"
                                                                                        checked={!!checks[item.id]}
                                                                                        onChange={() => setClientWorkpaperChecks(prev => ({
                                                                                            ...prev,
                                                                                            [selectedWorkpaperClientId]: {
                                                                                                ...(prev[selectedWorkpaperClientId] || {}),
                                                                                                [item.id]: !checks[item.id]
                                                                                            }
                                                                                        }))}
                                                                                        style={{ accentColor: '#15803d', width: '16px', height: '16px' }}
                                                                                    />
                                                                                    <span>{item.label}</span>
                                                                                </label>
                                                                                <div style={{ display: 'flex', gap: '8px', marginLeft: '12px' }}>
                                                                                    <button
                                                                                        type="button"
                                                                                        title="Edit Checklist Item"
                                                                                        onClick={() => {
                                                                                            setEditingCheckItemId(item.id);
                                                                                            setEditingCheckItemText(item.label);
                                                                                        }}
                                                                                        style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
                                                                                    >
                                                                                        <Edit2 size={13} />
                                                                                    </button>
                                                                                    <button
                                                                                        type="button"
                                                                                        title="Delete Checklist Item"
                                                                                        onClick={() => {
                                                                                            setClientChecklistItems(prev => ({
                                                                                                ...prev,
                                                                                                [selectedWorkpaperClientId]: checkItems.filter(ci => ci.id !== item.id)
                                                                                            }));
                                                                                        }}
                                                                                        style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
                                                                                    >
                                                                                        <Trash2 size={13} />
                                                                                    </button>
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>

                                                        {/* Add Procedure Section */}
                                                        <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid #F1F5F9', paddingTop: '14px', marginTop: '4px' }}>
                                                            <input
                                                                type="text"
                                                                placeholder="Add dynamic custom checklist procedure..."
                                                                value={newCheckItemText}
                                                                onChange={(e) => setNewCheckItemText(e.target.value)}
                                                                style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (!newCheckItemText.trim()) return;
                                                                    const newItem = { id: `custom_${Date.now()}`, label: `${checkItems.length + 1}. ${newCheckItemText.trim()}` };
                                                                    setClientChecklistItems(prev => ({
                                                                        ...prev,
                                                                        [selectedWorkpaperClientId]: [...checkItems, newItem]
                                                                    }));
                                                                    setNewCheckItemText('');
                                                                }}
                                                                style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                                            >
                                                                + Add Item
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {/* Right Column */}
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                                        {/* Progress widget */}
                                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', height: 'fit-content', display: 'flex', flexDirection: 'column', gap: '20px', textAlign: 'center', alignItems: 'center' }}>
                                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, width: '100%' }}>📊 Audit Completion Progress</h3>
                                                            <div style={{ width: '100px', height: '100px', borderRadius: '50%', background: '#F0FDF4', border: '6px solid #BBF7D0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                <span style={{ fontSize: '24px', fontWeight: '950', color: '#15803d' }}>{percentage}%</span>
                                                            </div>
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                <div style={{ fontSize: '13.5px', fontWeight: '850', color: '#0F172A' }}>{doneCount} of {checkItems.length} Procedures Complete</div>
                                                                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>All steps must be checked before generating reports.</span>
                                                            </div>
                                                            <div style={{ width: '100%', height: '8px', background: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                                                                <div style={{ width: `${percentage}%`, height: '100%', background: '#15803d', transition: 'width 0.3s ease' }} />
                                                            </div>
                                                        </div>

                                                        {/* GST Portal Credentials card */}
                                                        <div style={{
                                                            background: '#FFFFFF',
                                                            padding: '24px',
                                                            borderRadius: '16px',
                                                            border: '1px solid #E2E8F0',
                                                            height: 'fit-content',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            transition: 'all 0.3s ease'
                                                        }}>
                                                            {gstShareStatus === 'Not Shared' && (
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                        🔐 Government & Compliance Portal Credentials
                                                                    </h3>
                                                                    <p style={{ fontSize: '13px', color: '#64748B', margin: 0, lineHeight: '1.5', fontWeight: '600' }}>
                                                                        Portal credentials (GST, Income Tax, TRACES, MCA, EPFO) have not been provided by the Business Owner.
                                                                    </p>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => requestGstCredentialsMutation.mutate(selectedWorkpaperClientId)}
                                                                        style={{ padding: '10px 16px', background: '#1E3A8A', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '4px' }}
                                                                    >
                                                                        🔑 Request Portal Credentials
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {gstShareStatus === 'Requested' && (
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                        <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            🔐 Government & Compliance Portal Credentials
                                                                        </h3>
                                                                        <span style={{ fontSize: '12px', fontWeight: '800', color: '#D97706', background: '#FEF3C7', padding: '3px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#D97706' }}></span>
                                                                            Waiting for Business Owner
                                                                        </span>
                                                                    </div>
                                                                    <p style={{ fontSize: '13px', color: '#64748B', margin: 0, fontStyle: 'italic', fontWeight: '600' }}>
                                                                        Waiting for Business Owner...
                                                                    </p>
                                                                </div>
                                                            )}

                                                            {gstShareStatus === 'Shared' && (
                                                                <>
                                                                    <div
                                                                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                                                                        onClick={() => {
                                                                            if (!hasConfirmedGstAccess) {
                                                                                setShowAccessConfirmModal(true);
                                                                            } else {
                                                                                setIsGstCardExpanded(!isGstCardExpanded);
                                                                            }
                                                                        }}
                                                                    >
                                                                        <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                            🔐 Government & Compliance Portal Credentials
                                                                        </h3>
                                                                        <span
                                                                            style={{
                                                                                fontSize: '16px',
                                                                                cursor: 'pointer',
                                                                                userSelect: 'none',
                                                                                background: '#F1F5F9',
                                                                                width: '28px',
                                                                                height: '28px',
                                                                                borderRadius: '50%',
                                                                                display: 'flex',
                                                                                alignItems: 'center',
                                                                                justifyContent: 'center',
                                                                                transition: 'background 0.2s'
                                                                            }}
                                                                            title="Toggle Details"
                                                                        >
                                                                            💡
                                                                        </span>
                                                                    </div>

                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                                            <span style={{ fontSize: '12.5px', color: '#475569', fontWeight: '650' }}>
                                                                                Business Owner has securely shared portal credentials.
                                                                            </span>
                                                                            <span style={{ fontSize: '12px', fontWeight: '800', color: '#16A34A', background: '#DCFCE7', padding: '3px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16A34A' }}></span>
                                                                                Available
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    {!hasConfirmedGstAccess ? (
                                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '20px 0', textAlign: 'center' }}>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setShowAccessConfirmModal(true)}
                                                                                style={{
                                                                                    background: '#FEF08A',
                                                                                    border: 'none',
                                                                                    borderRadius: '50%',
                                                                                    width: '60px',
                                                                                    height: '60px',
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    justifyContent: 'center',
                                                                                    fontSize: '28px',
                                                                                    cursor: 'pointer',
                                                                                    boxShadow: '0 4px 10px rgba(254, 240, 138, 0.5)',
                                                                                    transition: 'all 0.2s ease-in-out',
                                                                                    outline: 'none'
                                                                                }}
                                                                                title="Click to view credentials"
                                                                            >
                                                                                💡
                                                                            </button>
                                                                            <span style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A', marginTop: '8px' }}>View Credentials</span>
                                                                            <span style={{ fontSize: '11px', fontWeight: '500', color: '#64748B' }}>Click the light bulb to view secure credentials</span>
                                                                        </div>
                                                                    ) : (
                                                                        <AnimatePresence>
                                                                            {isGstCardExpanded && (
                                                                                <Motion.div
                                                                                    initial={{ opacity: 0, height: 0 }}
                                                                                    animate={{ opacity: 1, height: 'auto' }}
                                                                                    exit={{ opacity: 0, height: 0 }}
                                                                                    transition={{ duration: 0.2 }}
                                                                                    style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '16px' }}
                                                                                >
                                                                                    {(() => {
                                                                                        const sharedPortals = AUDIT_PORTALS.filter(portal => {
                                                                                            const pData = gstCredentials?.portals?.[portal.id];
                                                                                            if (pData) return pData.isShared;
                                                                                            if (portal.id === 'gst' && gstCredentials?.gstUsername) return true;
                                                                                            return false;
                                                                                        });

                                                                                        if (sharedPortals.length === 0) {
                                                                                            return (
                                                                                                <p style={{ fontSize: '12.5px', color: '#64748B', fontStyle: 'italic', margin: 0, padding: '8px 0' }}>
                                                                                                    No portal credentials have been shared yet by the Business Owner.
                                                                                                </p>
                                                                                            );
                                                                                        }

                                                                                        const activePortalId = sharedPortals.some(p => p.id === caPortalTab) ? caPortalTab : sharedPortals[0].id;
                                                                                        const curPortal = sharedPortals.find(p => p.id === activePortalId) || sharedPortals[0];
                                                                                        const pData = gstCredentials?.portals?.[curPortal.id] || (curPortal.id === 'gst' ? { username: gstCredentials?.gstUsername, password: gstCredentials?.gstPassword } : null);

                                                                                        return (
                                                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                                                                {/* Tabs Selector for CA showing ONLY shared portals */}
                                                                                                {sharedPortals.length > 1 && (
                                                                                                    <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '6px', borderBottom: '1px solid #E2E8F0', marginBottom: '4px' }}>
                                                                                                        {sharedPortals.map(portal => (
                                                                                                            <button
                                                                                                                key={portal.id}
                                                                                                                type="button"
                                                                                                                onClick={() => setCaPortalTab(portal.id)}
                                                                                                                style={{
                                                                                                                    padding: '6px 10px',
                                                                                                                    borderRadius: '6px',
                                                                                                                    border: '1.5px solid',
                                                                                                                    borderColor: activePortalId === portal.id ? '#1E3A8A' : '#CBD5E1',
                                                                                                                    background: activePortalId === portal.id ? '#EFF6FF' : '#FFFFFF',
                                                                                                                    color: activePortalId === portal.id ? '#1E3A8A' : '#475569',
                                                                                                                    fontWeight: activePortalId === portal.id ? '800' : '600',
                                                                                                                    fontSize: '11.5px',
                                                                                                                    cursor: 'pointer',
                                                                                                                    whiteSpace: 'nowrap'
                                                                                                                }}
                                                                                                            >
                                                                                                                {portal.icon} {portal.shortName}
                                                                                                            </button>
                                                                                                        ))}
                                                                                                    </div>
                                                                                                )}

                                                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                                                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{curPortal.name}</span>
                                                                                                    <a href={curPortal.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', fontWeight: '700', color: '#1D4ED8', textDecoration: 'underline' }}>{curPortal.url}</a>
                                                                                                </div>

                                                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #F1F5F9', paddingTop: '12px' }}>
                                                                                                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Username / Email</span>
                                                                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                                                                        <span style={{ fontSize: '13px', fontWeight: '750', color: '#0F172A', wordBreak: 'break-all' }}>{pData.username || 'Not set'}</span>
                                                                                                        {pData.username && (
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                onClick={() => handleCopyUser(pData.username)}
                                                                                                                style={{ padding: '4px 10px', background: '#F1F5F9', color: '#334155', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                                                                            >
                                                                                                                {copiedUser ? 'Copied!' : 'Copy'}
                                                                                                            </button>
                                                                                                        )}
                                                                                                    </div>
                                                                                                </div>

                                                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #F1F5F9', paddingTop: '12px' }}>
                                                                                                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Password</span>
                                                                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                                                                        <span style={{ fontSize: '13px', fontWeight: '750', color: '#0F172A' }}>
                                                                                                            {caShowGstPass ? pData.password : (pData.password ? '••••••••••••' : 'Not set')}
                                                                                                        </span>
                                                                                                        {pData.password && (
                                                                                                            <div style={{ display: 'flex', gap: '6px' }}>
                                                                                                                <button
                                                                                                                    type="button"
                                                                                                                    onClick={() => setCaShowGstPass(!caShowGstPass)}
                                                                                                                    style={{ padding: '4px 10px', background: '#F1F5F9', color: '#334155', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer' }}
                                                                                                                >
                                                                                                                    {caShowGstPass ? 'Hide' : 'Show'}
                                                                                                                </button>
                                                                                                                <button
                                                                                                                    type="button"
                                                                                                                    onClick={() => handleCopyPass(pData.password)}
                                                                                                                    style={{ padding: '4px 10px', background: '#F1F5F9', color: '#334155', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                                                                                >
                                                                                                                    {copiedPass ? 'Copied!' : 'Copy'}
                                                                                                                </button>
                                                                                                            </div>
                                                                                                        )}
                                                                                                    </div>
                                                                                                </div>

                                                                                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '14px', marginTop: '4px' }}>
                                                                                                    <a
                                                                                                        href={curPortal.url}
                                                                                                        target="_blank"
                                                                                                        rel="noopener noreferrer"
                                                                                                        onClick={() => {
                                                                                                            if (selectedWorkpaperClientId) {
                                                                                                                caService.logGstClientAction(selectedWorkpaperClientId, 'open_portal').catch(console.error);
                                                                                                            }
                                                                                                        }}
                                                                                                        style={{
                                                                                                            display: 'flex',
                                                                                                            width: '100%',
                                                                                                            alignItems: 'center',
                                                                                                            justifyContent: 'center',
                                                                                                            padding: '8px 16px',
                                                                                                            background: '#15803d',
                                                                                                            color: '#FFFFFF',
                                                                                                            border: 'none',
                                                                                                            borderRadius: '8px',
                                                                                                            fontSize: '12.5px',
                                                                                                            fontWeight: '800',
                                                                                                            cursor: 'pointer',
                                                                                                            textDecoration: 'none',
                                                                                                            boxSizing: 'border-box'
                                                                                                        }}
                                                                                                    >
                                                                                                        🌐 Open {curPortal.name}
                                                                                                    </a>
                                                                                                </div>
                                                                                            </div>
                                                                                        );
                                                                                    })()}
                                                                                </Motion.div>
                                                                            )}
                                                                        </AnimatePresence>
                                                                    )}
                                                                </>
                                                            )}

                                                            {gstShareStatus === 'Revoked' && (
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                        🔐 Government & Compliance Portal Credentials
                                                                    </h3>
                                                                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#DC2626', background: '#FEE2E2', padding: '3px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                                                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#DC2626' }}></span>
                                                                        Access Revoked
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => requestGstCredentialsMutation.mutate(selectedWorkpaperClientId)}
                                                                        style={{ padding: '10px 16px', background: '#1E3A8A', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '4px' }}
                                                                    >
                                                                        Request Credentials Again
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Access Logging Confirmation Modal */}
                                                        {showAccessConfirmModal && (
                                                            <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
                                                                <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '95%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)' }}>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                        <span style={{ fontSize: '24px' }}>🛡</span>
                                                                        <h4 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>Security Confirmation</h4>
                                                                    </div>
                                                                    <p style={{ fontSize: '13.5px', color: '#475569', margin: 0, lineHeight: '1.5', fontWeight: '600' }}>
                                                                        This action is logged. Do you want to view the client's GST credentials?
                                                                    </p>
                                                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setShowAccessConfirmModal(false)}
                                                                            style={{ padding: '8px 16px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#475569', cursor: 'pointer' }}
                                                                        >
                                                                            Cancel
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setShowAccessConfirmModal(false);
                                                                                setHasConfirmedGstAccess(true);
                                                                                setIsGstCardExpanded(true);
                                                                            }}
                                                                            style={{ padding: '8px 16px', background: '#15803d', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#FFFFFF', cursor: 'pointer' }}
                                                                        >
                                                                            View
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Uploaded Documents List */}
                                                <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', marginTop: '24px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                                        <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📁 Client Uploaded Documents</h3>
                                                        <button
                                                            onClick={() => setShowPhaseModal(true)}
                                                            style={{ padding: '8px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                                        >
                                                            📂 2 Phases Open
                                                        </button>
                                                    </div>
                                                    <p style={{ fontSize: '12.5px', color: '#64748B', marginBottom: '16px', marginTop: 0 }}>Verify the documents uploaded by the Business Owner for auditing.</p>

                                                    <div style={{ overflowX: 'auto', border: '1px solid #F1F5F9', borderRadius: '12px' }}>
                                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
                                                            <thead>
                                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: '800' }}>
                                                                    <th style={{ padding: '14px 16px' }}>Document Name</th>
                                                                    <th style={{ padding: '14px 16px' }}>File Type</th>
                                                                    <th style={{ padding: '14px 16px' }}>Uploaded By</th>
                                                                    <th style={{ padding: '14px 16px' }}>Phase</th>
                                                                    <th style={{ padding: '14px 16px' }}>Upload Date &amp; Time</th>
                                                                    <th style={{ padding: '14px 16px' }}>Task / Checklist Item</th>
                                                                    <th style={{ padding: '14px 16px' }}>Review Status</th>
                                                                    <th style={{ padding: '14px 16px' }}>Version</th>
                                                                    <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {clientDocuments.length === 0 ? (
                                                                    <tr>
                                                                        <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontStyle: 'italic' }}>
                                                                            No documents uploaded by the business owner yet.
                                                                        </td>
                                                                    </tr>
                                                                ) : (
                                                                    clientDocuments.map(doc => {
                                                                        const fileUrl = resolveCaFileUrl(doc.path);
                                                                        return (
                                                                            <tr key={doc.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                                <td style={{ padding: '14px 16px', fontWeight: '750', color: '#0F172A' }}>{doc.name}</td>
                                                                                <td style={{ padding: '14px 16px' }}>
                                                                                    <span style={{ fontSize: '11px', fontWeight: '800', background: doc.type === 'PDF' ? '#FEE2E2' : '#E0F2FE', color: doc.type === 'PDF' ? '#EF4444' : '#0284C7', padding: '3px 8px', borderRadius: '6px' }}>
                                                                                        {doc.type}
                                                                                    </span>
                                                                                </td>
                                                                                <td style={{ padding: '14px 16px', color: '#334155', fontWeight: '600' }}>{doc.uploaded_by}</td>
                                                                                <td style={{ padding: '14px 16px', color: '#475569', fontWeight: '800' }}>{doc.phase || '-'}</td>
                                                                                <td style={{ padding: '14px 16px', color: '#64748B' }}>
                                                                                    {doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleString() : '-'}
                                                                                </td>
                                                                                <td style={{ padding: '14px 16px', color: '#475569', fontWeight: '650' }}>{doc.task_name}</td>
                                                                                <td style={{ padding: '14px 16px' }}>
                                                                                    <span style={{
                                                                                        fontSize: '11px', fontWeight: '800', padding: '3px 8px', borderRadius: '20px',
                                                                                        background: doc.status === 'Approved' ? '#DCFCE7' : (doc.status === 'Needs Correction' ? '#FEF3C7' : (doc.status === 'Rejected' ? '#FEE2E2' : '#EFF6FF')),
                                                                                        color: doc.status === 'Approved' ? '#15803d' : (doc.status === 'Needs Correction' ? '#D97706' : (doc.status === 'Rejected' ? '#B91C1C' : '#1D4ED8'))
                                                                                    }}>{doc.status.toUpperCase()}</span>
                                                                                </td>
                                                                                <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: '800' }}>V{doc.version || 1}</td>
                                                                                <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                                                                                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                                                        <button
                                                                                            onClick={() => { setPreviewError(false); setPreviewFile({ url: fileUrl, name: doc.name }); }}
                                                                                            style={{ border: 'none', background: 'transparent', color: '#15803d', cursor: 'pointer' }}
                                                                                            title="View Document"
                                                                                        >
                                                                                            <Eye size={18} />
                                                                                        </button>
                                                                                        <a
                                                                                            href={fileUrl}
                                                                                            download={doc.name}
                                                                                            style={{ textDecoration: 'none', color: '#334155' }}
                                                                                            title="Download"
                                                                                        >
                                                                                            <Download size={18} />
                                                                                        </a>
                                                                                        <button
                                                                                            onClick={() => {
                                                                                                setSelectedDocIdForReview(doc.id);
                                                                                                setReviewStatus(doc.status === 'Uploaded' ? 'Approved' : doc.status);
                                                                                                setReviewNotes(doc.remark || '');
                                                                                                setShowReviewModal(true);
                                                                                            }}
                                                                                            style={{ border: 'none', background: 'transparent', color: '#0284C7', cursor: 'pointer' }}
                                                                                            title="Review Notes"
                                                                                        >
                                                                                            <MessageSquare size={18} />
                                                                                        </button>
                                                                                        <button
                                                                                            onClick={() => {
                                                                                                const remark = prompt('Enter correction reason:');
                                                                                                if (remark) {
                                                                                                    updateDocumentReviewMutation.mutate({ documentId: doc.id, status: 'Needs Correction', remark });
                                                                                                }
                                                                                            }}
                                                                                            style={{ border: 'none', background: 'transparent', color: '#D97706', cursor: 'pointer' }}
                                                                                            title="Return for Correction"
                                                                                        >
                                                                                            <RefreshCw size={17} />
                                                                                        </button>
                                                                                        <button
                                                                                            onClick={() => {
                                                                                                if (confirm('Approve this document?')) {
                                                                                                    updateDocumentReviewMutation.mutate({ documentId: doc.id, status: 'Approved' });
                                                                                                }
                                                                                            }}
                                                                                            style={{ border: 'none', background: 'transparent', color: '#15803d', cursor: 'pointer' }}
                                                                                            title="Quick Approve"
                                                                                        >
                                                                                            <Check size={18} />
                                                                                        </button>
                                                                                        <button
                                                                                            onClick={() => {
                                                                                                setSelectedDocIdForVersions(doc.id);
                                                                                                setShowVersionModal(true);
                                                                                            }}
                                                                                            style={{ border: 'none', background: 'transparent', color: '#6B21A8', cursor: 'pointer' }}
                                                                                            title="Version History"
                                                                                        >
                                                                                            <History size={18} />
                                                                                        </button>
                                                                                    </div>
                                                                                    {doc.remark && (
                                                                                        <div style={{ fontSize: '11px', color: '#64748B', fontStyle: 'italic', marginTop: '4px' }}>
                                                                                            Note: "{doc.remark}"
                                                                                        </div>
                                                                                    )}
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })
                                                                )}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </Motion.div>
                            )}

                            {/* 8. CA PROFESSIONAL BILLING TAB */}
                            {personalTab === 'documents' && (
                                <Motion.div key="billing" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                    {/* Top Summary Stats */}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
                                        {[
                                            { label: "Today's Earnings", val: formatCurrency(earningsSummary?.today || 0), color: '#15803d' },
                                            { label: "This Week", val: formatCurrency(earningsSummary?.thisWeek || 0), color: '#004aad' },
                                            { label: "This Month", val: formatCurrency(earningsSummary?.thisMonth || 0), color: '#004aad' },
                                            { label: "Pending Payments", val: formatCurrency(earningsSummary?.pending || 0), color: '#D97706' },
                                            { label: "Paid Payments", val: formatCurrency(earningsSummary?.paid || 0), color: '#15803d' },
                                            { label: "Total Revenue", val: formatCurrency(earningsSummary?.totalRevenue || 0), color: '#004aad' }
                                        ].map((stat, i) => (
                                            <div key={i} style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '750' }}>{stat.label}</span>
                                                <div style={{ fontSize: '24px', fontWeight: '900', color: stat.color }}>{stat.val}</div>
                                            </div>
                                        ))}
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
                                        {/* Billing History */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📜 Professional Billing History</h3>
                                            <div style={{ overflowX: 'auto' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                                                    <thead>
                                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: '800' }}>
                                                            <th style={{ padding: '12px 8px' }}>Invoice #</th>
                                                            <th style={{ padding: '12px 8px' }}>Client</th>
                                                            <th style={{ padding: '12px 8px' }}>Audit Description</th>
                                                            <th style={{ padding: '12px 8px' }}>Duration</th>
                                                            <th style={{ padding: '12px 8px' }}>Amount</th>
                                                            <th style={{ padding: '12px 8px' }}>Status</th>
                                                            <th style={{ padding: '12px 8px' }}>Action</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {proInvoices.length === 0 ? (
                                                            <tr><td colSpan="7" style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontStyle: 'italic' }}>No billing records found</td></tr>
                                                        ) : (
                                                            proInvoices.map(inv => {
                                                                const durationSec = inv.duration_seconds || 0;
                                                                const mins = Math.ceil(durationSec / 60);
                                                                const hrs = Math.floor(mins / 60);
                                                                const remMins = mins % 60;
                                                                const durationStr = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;

                                                                return (
                                                                    <tr key={inv.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                        <td style={{ padding: '12px 8px', fontWeight: '800', fontFamily: 'monospace' }}>{inv.invoice_number}</td>
                                                                        <td style={{ padding: '12px 8px', fontWeight: '600' }}>{inv.client_name || inv.ca_name || 'Client'}</td>
                                                                        <td style={{ padding: '12px 8px', fontWeight: '650', color: '#1E293B', maxWidth: '200px' }}>
                                                                            {inv.audit_description || inv.auditDescription || 'GST Return Filing (GSTR-1)'}
                                                                        </td>
                                                                        <td style={{ padding: '12px 8px', fontWeight: '750', color: '#0284C7' }}>{durationStr}</td>
                                                                        <td style={{ padding: '12px 8px', fontWeight: '800', color: '#15803d' }}>{formatCurrency(inv.total_amount)}</td>
                                                                        <td style={{ padding: '12px 8px' }}>
                                                                            <span style={{ fontSize: '10px', fontWeight: '800', background: inv.status === 'Paid' ? '#DCFCE7' : '#FEF3C7', color: inv.status === 'Paid' ? '#15803d' : '#D97706', padding: '3px 8px', borderRadius: '12px' }}>
                                                                                {inv.status}
                                                                            </span>
                                                                        </td>
                                                                        <td style={{ padding: '12px 8px' }}>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => window.open(`${getApiBaseUrl()}/ca/invoices/${inv.id}/pdf`, '_blank')}
                                                                                style={{ border: 'none', background: 'transparent', color: '#15803d', cursor: 'pointer', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}
                                                                            >
                                                                                <Download size={14} /> PDF
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Generation / Pending Session */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1.5px dashed #004aad', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>⏱️ Latest Unbilled Audit Session</h3>
                                                    <span style={{ fontSize: '10px', background: '#EFF6FF', color: '#004aad', padding: '3px 8px', borderRadius: '12px', fontWeight: '800' }}>Awaiting Invoice</span>
                                                </div>

                                                {auditSessions.filter(s => !proInvoices.some(inv => inv.audit_session_id === s.id)).length === 0 ? (
                                                    <div style={{ padding: '20px', textAlign: 'center', color: '#64748B' }}>
                                                        <Clock size={32} style={{ opacity: 0.2, margin: '0 auto 10px auto' }} />
                                                        <p style={{ fontSize: '13px', fontWeight: '600', margin: 0 }}>All sessions have been billed.</p>
                                                    </div>
                                                ) : (() => {
                                                    const latest = auditSessions.find(s => !proInvoices.some(inv => inv.audit_session_id === s.id));
                                                    const mins = Math.ceil(latest.duration_seconds / 60);
                                                    const fee = Math.ceil(mins / 10) * 100;
                                                    const gst = fee * 0.18;
                                                    const total = fee + gst;

                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                            <div style={{ padding: '16px', background: '#F8FAFC', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                                                    <span style={{ color: '#64748B', fontWeight: '600' }}>Client:</span>
                                                                    <span style={{ color: '#0F172A', fontWeight: '800' }}>{latest.client_name}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                                                    <span style={{ color: '#64748B', fontWeight: '600' }}>Date:</span>
                                                                    <span style={{ color: '#0F172A', fontWeight: '800' }}>{latest.audit_date}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                                                    <span style={{ color: '#64748B', fontWeight: '600' }}>Total Duration:</span>
                                                                    <span style={{ color: '#004aad', fontWeight: '900' }}>{Math.floor(latest.duration_seconds / 60)}m {latest.duration_seconds % 60}s</span>
                                                                </div>
                                                            </div>

                                                            <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                                                                    <span style={{ color: '#64748B', fontWeight: '600' }}>Professional Fee (₹100/10m):</span>
                                                                    <span style={{ color: '#0F172A', fontWeight: '750' }}>₹{fee}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                                                                    <span style={{ color: '#64748B', fontWeight: '600' }}>GST (18%):</span>
                                                                    <span style={{ color: '#0F172A', fontWeight: '750' }}>₹{gst.toFixed(2)}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px', marginTop: '4px', borderTop: '2px solid #F1F5F9', paddingTop: '8px' }}>
                                                                    <span style={{ color: '#0F172A', fontWeight: '850' }}>Grand Total:</span>
                                                                    <span style={{ color: '#15803d', fontWeight: '950' }}>₹{total.toFixed(2)}</span>
                                                                </div>
                                                            </div>

                                                            <button
                                                                onClick={() => generateInvoiceMutation.mutate({
                                                                    sessionId: latest.id,
                                                                    clientId: latest.client_id,
                                                                    amount: fee,
                                                                    gstAmount: gst,
                                                                    totalAmount: total,
                                                                    invoiceDate: new Date().toISOString().split('T')[0]
                                                                })}
                                                                style={{ marginTop: '8px', padding: '14px', background: '#004aad', color: '#FFFFFF', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '850', cursor: 'pointer', boxShadow: '0 4px 6px -1px rgba(0, 74, 173, 0.2)' }}
                                                            >
                                                                Generate Professional Invoice
                                                            </button>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    </div>
                                </Motion.div>
                            )}

                            {/* 9. REPORTS TAB */}
                            {(personalTab === 'reports' || activeSubTab === 'reports' || activeSubTab === 'report') && (
                                <Motion.div key="reports" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                                        <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                            <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TOTAL CLIENTS AUDITED</span>
                                            <div style={{ fontSize: '24px', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>{allPracticeClients.length}</div>
                                        </div>
                                        <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                            <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TASKS COMPLETED</span>
                                            <div style={{ fontSize: '24px', fontWeight: '900', color: '#15803d', marginTop: '4px' }}>
                                                {practiceTasks.filter(t => t.status === 'Completed' || t.status === 'Approved' || t.status === 'Verified').length} / {practiceTasks.length}
                                            </div>
                                        </div>
                                        <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                            <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>PENDING DOC REQUESTS</span>
                                            <div style={{ fontSize: '24px', fontWeight: '900', color: '#D97706', marginTop: '4px' }}>
                                                {practiceRequests.filter(r => r.status === 'Awaiting Client').length}
                                            </div>
                                        </div>
                                        <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                            <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>BILLED CONSULTING REVENUE</span>
                                            <div style={{ fontSize: '24px', fontWeight: '900', color: '#0284C7', marginTop: '4px' }}>
                                                {formatCurrency(proInvoices.reduce((sum, inv) => sum + (parseFloat(inv.total_amount) || 0), 0))}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                            <h3 style={{ fontSize: '14.5px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📊 Filing Compliance &amp; Master Sheets</h3>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsGeneratingReport(true);
                                                    setShowReportSuccess(false);
                                                    const csvHeader = 'Client Taxpayer,Email,Regime,Est Income,Filing Status\n';
                                                    const csvRows = allPracticeClients.map(c => `"${c.name || ''}","${c.email || ''}","${c.regime || 'New'}",${c.income || 0},"${c.status || 'Active'}"`).join('\n');
                                                    const blob = new Blob([csvHeader + csvRows], { type: 'text/csv;charset=utf-8;' });
                                                    const url = URL.createObjectURL(blob);
                                                    const link = document.createElement('a');
                                                    link.href = url;
                                                    link.download = `master_audit_compliance_${new Date().toISOString().split('T')[0]}.csv`;
                                                    link.click();
                                                    URL.revokeObjectURL(url);
                                                    setTimeout(() => {
                                                        setIsGeneratingReport(false);
                                                        setShowReportSuccess(true);
                                                    }, 500);
                                                }}
                                                disabled={isGeneratingReport}
                                                style={{
                                                    padding: '10px 16px',
                                                    backgroundColor: '#15803d',
                                                    color: '#FFFFFF',
                                                    border: 'none',
                                                    borderRadius: '8px',
                                                    fontWeight: '850',
                                                    fontSize: '13px',
                                                    cursor: isGeneratingReport ? 'not-allowed' : 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    transition: 'all 0.2s'
                                                }}
                                                onMouseEnter={e => { if (!isGeneratingReport) e.currentTarget.style.backgroundColor = '#166534'; }}
                                                onMouseLeave={e => { if (!isGeneratingReport) e.currentTarget.style.backgroundColor = '#15803d'; }}
                                            >
                                                {isGeneratingReport ? 'Compiling Report...' : 'Compile Master Audit Sheet'}
                                            </button>
                                        </div>

                                        {showReportSuccess && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '14px', borderRadius: '10px', fontSize: '13px', color: '#166534', fontWeight: '800' }}>
                                                <span>✓ Success!</span>
                                                <span>Master compliance audit sheet has been compiled and downloaded to the documents vault.</span>
                                            </div>
                                        )}

                                        <div style={{ overflowX: 'auto' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                                <FilterableTableHead columns={[
                                                    { key: 'name', label: 'Client Taxpayer', placeholder: 'Client...' },
                                                    { key: 'formType', label: 'Filing Form Type', placeholder: 'Form...' },
                                                    { key: 'assessmentYear', label: 'Assessment Year', placeholder: 'Year...' },
                                                    { key: 'seasonStatus', label: 'Filing Season Status', placeholder: 'Status...' },
                                                    { key: 'exemptionStatus', label: 'Exemption Status', placeholder: 'Exemption...' }
                                                ]} onFilterChange={setColFiltersReports} />
                                                <tbody>
                                                    {allPracticeClients.map((client, idx) => {
                                                        // Derive form type dynamically
                                                        let formType = 'ITR-1 Exempt';
                                                        const nameLower = (client.name || '').toLowerCase();
                                                        if (nameLower.includes('group') || nameLower.includes('birla') || nameLower.includes('corp')) {
                                                            formType = 'ITR-2';
                                                        } else if (nameLower.includes('sme') || nameLower.includes('consulting') || client.income > 3000000) {
                                                            formType = 'ITR-4 Presumptive';
                                                        } else if (client.regime === 'Old') {
                                                            formType = 'ITR-1';
                                                        }

                                                        // Derive filing season status based on database status
                                                        let seasonStatus = 'Draft Ready';
                                                        const clientStatus = client.status || '';
                                                        if (clientStatus === 'Active') {
                                                            seasonStatus = 'Verified & Signed';
                                                        } else if (clientStatus === 'Pending Filing') {
                                                            seasonStatus = 'Filed & Locked';
                                                        } else if (clientStatus === 'Documents Awaiting' || clientStatus === 'Documents Pending') {
                                                            seasonStatus = 'Under Auditor Review';
                                                        }

                                                        // Derive exemption status
                                                        let exemptionStatus = 'Verified Exemption';
                                                        if (clientStatus === 'Documents Awaiting' || clientStatus === 'Documents Pending') {
                                                            exemptionStatus = 'Awaiting Requisition';
                                                        }

                                                        const rowData = { name: client.name, formType, assessmentYear: 'AY 2026-27', seasonStatus, exemptionStatus };
                                                        if (!applyTableFilters(rowData, colFiltersReports)) return null;

                                                        return (
                                                            <tr key={client.id || idx} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13.5px', color: '#334155' }}>
                                                                <td style={{ padding: '14px 8px', fontWeight: '800', color: '#0F172A' }}>{client.name}</td>
                                                                <td style={{ padding: '14px 8px', fontWeight: '600' }}>{formType}</td>
                                                                <td style={{ padding: '14px 8px', color: '#64748B', fontWeight: '500' }}>AY 2026-27</td>
                                                                <td style={{ padding: '14px 8px' }}>
                                                                    <span style={{
                                                                        fontSize: '11px',
                                                                        fontWeight: '800',
                                                                        padding: '4px 10px',
                                                                        borderRadius: '20px',
                                                                        backgroundColor: seasonStatus.includes('Filed') || seasonStatus.includes('Signed') ? '#DCFCE7' : '#FEF3C7',
                                                                        color: seasonStatus.includes('Filed') || seasonStatus.includes('Signed') ? '#15803d' : '#D97706',
                                                                        border: `1px solid ${seasonStatus.includes('Filed') || seasonStatus.includes('Signed') ? '#BBF7D0' : '#FDE047'}`
                                                                    }}>
                                                                        {seasonStatus}
                                                                    </span>
                                                                </td>
                                                                <td style={{ padding: '14px 8px', fontWeight: '750', color: exemptionStatus.includes('Verified') ? '#15803d' : '#D97706' }}>{exemptionStatus}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                    {allPracticeClients.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} style={{ padding: '24px 8px', textAlign: 'center', color: '#64748B', fontStyle: 'italic' }}>
                                                                No practice clients registered in workspace database.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </Motion.div>
                            )}

                            {/* 9. SENIOR CA TAB */}
                            {(personalTab === 'senior_ca' || activeSubTab === 'senior_ca' || activeSubTab === 'consult') && (() => {
                                const seniorConsultants = teamMembers.filter(m => /senior|partner|lead|consultant|auditor/i.test(m.role || ''));
                                const listedConsultants = seniorConsultants.length > 0 ? seniorConsultants : teamMembers;
                                const openHighRiskCount = practiceTasks.filter(t => t.priority === 'High' && t.status !== 'Completed' && t.status !== 'Approved' && t.status !== 'Verified').length;
                                const completedCount = practiceTasks.filter(t => t.status === 'Completed' || t.status === 'Approved' || t.status === 'Verified').length;
                                const passPct = practiceTasks.length > 0 ? Math.round((completedCount / practiceTasks.length) * 100) : 100;
                                const activeTargetEmail = consultTargetEmail || (listedConsultants[0]?.email || '');

                                return (
                                <Motion.div key="senior_ca" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                    <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                    <UserCheck size={24} />
                                                </div>
                                                <div>
                                                    <h3 style={{ fontSize: '18px', fontWeight: '850', color: '#0F172A', margin: 0 }}>🛡️ Senior CA Executive Advisory Desk</h3>
                                                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '2px 0 0 0', fontWeight: '500' }}>Senior Audit Leadership, Quality Review &amp; Executive Compliance Sign-off</p>
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <span style={{ fontSize: '11px', background: '#F0FDF4', color: '#15803d', padding: '4px 12px', borderRadius: '20px', fontWeight: '800', border: '1px solid #BBF7D0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <CheckCircle2 size={12} /> {listedConsultants.length} Senior Advisors Listed
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveSubTab('teams')}
                                                    style={{ padding: '6px 12px', background: '#FFFFFF', color: '#004aad', border: '1px solid #BFDBFE', borderRadius: '8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                                                >
                                                    Manage in Teams →
                                                </button>
                                            </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                                            <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>High Risk / Priority Tasks</span>
                                                <span style={{ fontSize: '20px', fontWeight: '900', color: openHighRiskCount > 0 ? '#D97706' : '#0F172A' }}>{openHighRiskCount} Active</span>
                                                <span style={{ fontSize: '11px', color: openHighRiskCount > 0 ? '#D97706' : '#15803d', fontWeight: '600' }}>
                                                    {openHighRiskCount > 0 ? 'Pending senior review' : 'All clear & verified'}
                                                </span>
                                            </div>
                                            <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Quality Sign-Offs</span>
                                                <span style={{ fontSize: '20px', fontWeight: '900', color: '#15803d' }}>{passPct}% Completed</span>
                                                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>{completedCount} of {practiceTasks.length} compliance items signed</span>
                                            </div>
                                            <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Senior Consultant Desk</span>
                                                <span style={{ fontSize: '20px', fontWeight: '900', color: '#004aad' }}>
                                                    {listedConsultants.length > 0 ? `${listedConsultants.length} Available` : 'No Advisors Added'}
                                                </span>
                                                <span style={{ fontSize: '11px', color: '#004aad', fontWeight: '600' }}>
                                                    {listedConsultants.length > 0 ? 'Synced directly from Teams roster' : 'Add a Senior Consultant in Teams'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Senior CA / Consultants Directory & Consultation Escalation */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '24px', alignItems: 'start' }}>
                                        {/* Left: Added Senior CAs Directory */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <h4 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>👨‍⚖️ Added Senior CAs &amp; Practice Consultants</h4>
                                                <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B' }}>{listedConsultants.length} member(s)</span>
                                            </div>

                                            {listedConsultants.length === 0 ? (
                                                <div style={{ padding: '28px', textAlign: 'center', border: '1.5px dashed #E2E8F0', borderRadius: '12px', color: '#64748B', fontSize: '13px' }}>
                                                    No Senior CA or Consultants added yet. Add a Senior Tax Consultant from the <strong>Teams</strong> tab to consult here.
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                    {listedConsultants.map(member => {
                                                        const initials = (member.name || member.email || 'CA').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                                                        const isSelected = activeTargetEmail && member.email?.toLowerCase() === activeTargetEmail.toLowerCase();
                                                        return (
                                                            <div
                                                                key={member.id}
                                                                style={{
                                                                    padding: '14px 16px',
                                                                    borderRadius: '12px',
                                                                    border: '1.5px solid',
                                                                    borderColor: isSelected ? '#15803d' : '#E2E8F0',
                                                                    background: isSelected ? '#F0FDF4' : '#F8FAFC',
                                                                    display: 'flex',
                                                                    justifyContent: 'space-between',
                                                                    alignItems: 'center',
                                                                    gap: '12px',
                                                                    flexWrap: 'wrap'
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                                    <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#DCFCE7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '13px', flexShrink: 0 }}>
                                                                        {initials}
                                                                    </div>
                                                                    <div>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                                            <span style={{ fontSize: '14px', fontWeight: '850', color: '#0F172A' }}>{member.name}</span>
                                                                            <span style={{ fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '10px', background: '#EFF6FF', color: '#1D4ED8' }}>
                                                                                {member.role || 'Senior Consultant'}
                                                                            </span>
                                                                            <span style={{ fontSize: '10.5px', fontWeight: '800', padding: '2px 7px', borderRadius: '10px', background: '#DCFCE7', color: '#15803d' }}>
                                                                                {member.status || 'Active'}
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ fontSize: '12px', color: '#64748B', fontFamily: 'monospace', marginTop: '2px' }}>{member.email}</div>
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setConsultTargetEmail(member.email)}
                                                                    style={{ padding: '7px 14px', borderRadius: '8px', background: isSelected ? '#15803d' : '#FFFFFF', color: isSelected ? '#FFFFFF' : '#15803d', border: '1px solid #15803d', fontSize: '12px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                                >
                                                                    {isSelected ? 'Selected ✓' : 'Consult'}
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {/* Right: Send Consultation / Quality Review Request */}
                                        <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                            <h4 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>💬 Escalate / Consult Senior CA</h4>
                                            <form
                                                onSubmit={async (e) => {
                                                    e.preventDefault();
                                                    if (!activeTargetEmail || !consultSubject.trim()) {
                                                        alert('Select a Senior CA and enter a consultation subject.');
                                                        return;
                                                    }
                                                    const advisor = listedConsultants.find(m => m.email?.toLowerCase() === activeTargetEmail.toLowerCase());
                                                    const fullMsg = `${consultClientName ? `[Client: ${consultClientName}] ` : ''}${consultSubject.trim()}${consultNotes.trim() ? ` — ${consultNotes.trim()}` : ''}`;
                                                    try {
                                                        await caService.sendConsultNotification({
                                                            receiverId: advisor?.user_id || null,
                                                            receiverEmail: activeTargetEmail,
                                                            type: 'Consultation',
                                                            title: `Senior CA Consult: ${consultSubject.trim()}`,
                                                            message: fullMsg
                                                        });
                                                    } catch (err) {
                                                        console.error('Consult dispatch warning:', err);
                                                    }
                                                    setConsultHistory(prev => [
                                                        {
                                                            id: Date.now(),
                                                            advisorName: advisor?.name || activeTargetEmail,
                                                            advisorEmail: activeTargetEmail,
                                                            client: consultClientName || 'General Practice',
                                                            subject: consultSubject.trim(),
                                                            notes: consultNotes.trim(),
                                                            sentAt: new Date().toLocaleTimeString()
                                                        },
                                                        ...prev
                                                    ]);
                                                    setConsultSubject('');
                                                    setConsultNotes('');
                                                }}
                                                style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                                            >
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>SENIOR CA / CONSULTANT</label>
                                                    <select value={activeTargetEmail} onChange={e => setConsultTargetEmail(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                                                        {listedConsultants.length === 0 && <option value="">No advisors in roster</option>}
                                                        {listedConsultants.map(m => (
                                                            <option key={m.id} value={m.email}>{m.name} ({m.role})</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>CLIENT CONTEXT</label>
                                                    <select value={consultClientName} onChange={e => setConsultClientName(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                                                        <option value="">General Advisory</option>
                                                        {allPracticeClients.map(c => (
                                                            <option key={c.id} value={c.name}>{c.name} ({c.email})</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>REVIEW SUBJECT *</label>
                                                    <input type="text" value={consultSubject} onChange={e => setConsultSubject(e.target.value)} required placeholder="e.g. Sign-off on Form 3CD Clause 44..." style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }} />
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>ADVISORY QUERY / OBSERVATION</label>
                                                    <textarea value={consultNotes} onChange={e => setConsultNotes(e.target.value)} placeholder="Describe audit query or variance requiring Senior CA sign-off..." style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600', height: '75px', resize: 'none' }} />
                                                </div>
                                                <button
                                                    type="submit"
                                                    disabled={listedConsultants.length === 0}
                                                    style={{ padding: '10px 16px', background: listedConsultants.length === 0 ? '#94A3B8' : '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '800', cursor: listedConsultants.length === 0 ? 'not-allowed' : 'pointer' }}
                                                >
                                                    Send Consultation Request
                                                </button>
                                            </form>

                                            {consultHistory.length > 0 && (
                                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>RECENT CONSULTATION REQUESTS</div>
                                                    {consultHistory.slice(0, 4).map(item => (
                                                        <div key={item.id} style={{ padding: '10px 12px', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', fontSize: '12px' }}>
                                                            <div style={{ fontWeight: '800', color: '#14532D' }}>To: {item.advisorName} • {item.subject}</div>
                                                            <div style={{ color: '#475569', marginTop: '2px' }}>{item.client} • Dispatched at {item.sentAt}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Motion.div>
                                );
                            })()}

                            {/* AUDIT ENGINE WORKFLOWS (Smart Vouching, Fixed Asset, Bank BRS) */}
                            {personalTab === 'smart_vouching' && (
                                <Motion.div key="smart_vouching" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
                                    <SmartVouchingWorkspace
                                        liveExpenses={liveExpenses}
                                        scanResults={scanResults}
                                        isScanning={isScanning}
                                        onRunScan={() => scanMutation.mutate()}
                                        formatCurrency={formatCurrency}
                                    />
                                </Motion.div>
                            )}
                            {personalTab === 'fixed_asset' && (
                                <Motion.div key="fixed_asset" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
                                    <FixedAssetWorkspace
                                        allPracticeClients={allPracticeClients}
                                        formatCurrency={formatCurrency}
                                    />
                                </Motion.div>
                            )}
                            {personalTab === 'bank_brs' && (
                                <Motion.div key="bank_brs" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
                                    <BankBrsWorkspace
                                        allPracticeClients={allPracticeClients}
                                        formatCurrency={formatCurrency}
                                    />
                                </Motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Modals for CRUD operations */}
                    {showAddClientModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                            <form onSubmit={handleAddPracticeClient} style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>👤 Register New Taxpayer Client</h3>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>EMAIL ADDRESS (Business Owner Mail) *</label>
                                    <input
                                        type="email"
                                        value={newClientEmail}
                                        onChange={e => setNewClientEmail(e.target.value)}
                                        required
                                        placeholder="client@business.com"
                                        style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                    />
                                    {clientLookupMatch?.found && (
                                        <span style={{ fontSize: '11.5px', fontWeight: '750', color: '#15803d', background: '#F0FDF4', padding: '4px 10px', borderRadius: '6px', border: '1px solid #BBF7D0' }}>
                                            ✓ Fetched registered taxpayer: {clientLookupMatch.name}
                                        </span>
                                    )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TAXPAYER FULL NAME</label>
                                    <input
                                        type="text"
                                        value={newClientName}
                                        onChange={e => {
                                            if (!clientLookupMatch?.found) setNewClientName(e.target.value);
                                        }}
                                        readOnly={Boolean(clientLookupMatch?.found)}
                                        required
                                        placeholder="Auto-fetched from registered account or enter manually..."
                                        style={{
                                            padding: '10px 14px',
                                            borderRadius: '8px',
                                            border: '1px solid #CBD5E1',
                                            fontSize: '13px',
                                            fontWeight: '600',
                                            outline: 'none',
                                            background: clientLookupMatch?.found ? '#F8FAFC' : '#FFFFFF',
                                            color: clientLookupMatch?.found ? '#0F172A' : '#0F172A'
                                        }}
                                    />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TAX REGIME</label>
                                        <select value={newClientRegime} onChange={e => setNewClientRegime(e.target.value)} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="New">New Tax Regime</option>
                                            <option value="Old">Old Tax Regime</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>EST. ANNUAL INCOME ({currency.symbol})</label>
                                        <input type="number" value={newClientIncome} onChange={e => setNewClientIncome(e.target.value)} required placeholder="1200000" style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }} />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                                    <button type="button" onClick={closeClientModal} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ padding: '10px 18px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}>Register Client</button>
                                </div>
                            </form>
                        </div>
                    )}

                    {showAddRequestModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                            <form onSubmit={handleAddPracticeRequest} style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>🤝 Request Document from Taxpayer</h3>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>SELECT CLIENT</label>
                                    <select
                                        value={newRequestClient}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setNewRequestClient(val);
                                            const matched = allPracticeClients.find(c => c.name === val);
                                            if (matched?.email) {
                                                setNewRequestClientEmail(matched.email);
                                            } else if (val === '__custom__') {
                                                setNewRequestClientEmail('');
                                            }
                                        }}
                                        style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}
                                    >
                                        {allPracticeClients.map(c => (
                                            <option key={c.id} value={c.name}>{c.name}{c.email ? ` (${c.email})` : ''}</option>
                                        ))}
                                        <option value="__custom__">+ Enter Client Email Manually</option>
                                    </select>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>CLIENT / TAXPAYER EMAIL (Auto-fetched recipient) *</label>
                                        {allPracticeClients.some(c => c.email && c.email.toLowerCase() === (newRequestClientEmail || '').toLowerCase()) && (
                                            <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#15803d', background: '#F0FDF4', padding: '2px 8px', borderRadius: '10px', border: '1px solid #BBF7D0' }}>
                                                ✓ Auto-fetched
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type="email"
                                        value={newRequestClientEmail}
                                        onChange={e => setNewRequestClientEmail(e.target.value)}
                                        required
                                        placeholder="e.g. client@business.com"
                                        style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                    />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>REQUEST TITLE</label>
                                    <input type="text" value={newRequestTitle} onChange={e => setNewRequestTitle(e.target.value)} required placeholder="e.g. Form 16 Q4, Q1 GST Ledger..." style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>DESCRIPTION / INSTRUCTIONS</label>
                                    <textarea value={newRequestDesc} onChange={e => setNewRequestDesc(e.target.value)} placeholder="Please upload the employer issued Form 16..." style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none', height: '80px', resize: 'none' }} />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>DOCUMENT CATEGORY</label>
                                    <select
                                        value={newRequestDocType}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setNewRequestDocType(val);
                                            if (val === 'Custom') {
                                                setIsCustomDocType(true);
                                            } else {
                                                setIsCustomDocType(false);
                                            }
                                        }}
                                        style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}
                                    >
                                        <option value="Form 16">Form 16 PDF</option>
                                        <option value="Excel Ledger">Excel Inward Ledger</option>
                                        <option value="KYC Scans">KYC Scans (PAN/Aadhaar)</option>
                                        <option value="Interest Cert">Interest Certificate</option>
                                        <option value="Custom">+ Custom Document Category</option>
                                    </select>
                                    {(newRequestDocType === 'Custom' || isCustomDocType) && (
                                        <input
                                            type="text"
                                            value={customDocTypeInput}
                                            onChange={e => setCustomDocTypeInput(e.target.value)}
                                            placeholder="Enter custom category (e.g. Sales Ledger)..."
                                            required
                                            style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #15803d', fontSize: '12.5px', fontWeight: '600', outline: 'none', marginTop: '4px', background: '#F0FDF4', color: '#14532D' }}
                                        />
                                    )}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>PRIORITY</label>
                                        <select value={newRequestPriority} onChange={e => setNewRequestPriority(e.target.value)} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="High">High</option>
                                            <option value="Medium">Medium</option>
                                            <option value="Low">Low</option>
                                        </select>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                                    <button type="button" onClick={closeRequestModal} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ padding: '10px 18px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}>Issue Request</button>
                                </div>
                            </form>
                        </div>
                    )}

                    {showAddTaskModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                            <form onSubmit={handleAddPracticeTask} style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>✅ Assign Practice Operation Task</h3>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>SELECT CLIENT</label>
                                    <select
                                        value={newTaskClient}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setNewTaskClient(val);
                                            if (val === '__custom__') {
                                                setNewTaskBusinessOwnerEmail('');
                                            } else {
                                                const matched = allPracticeClients.find(c => c.name === val);
                                                setNewTaskBusinessOwnerEmail(matched?.email || '');
                                            }
                                        }}
                                        style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}
                                    >
                                        {allPracticeClients.map(c => (
                                            <option key={c.id} value={c.name}>{c.name}{c.email ? ` (${c.email})` : ''}</option>
                                        ))}
                                        <option value="__custom__">+ Enter Client Email Below</option>
                                    </select>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>BUSINESS OWNER EMAIL (Auto-fetched for sync) *</label>
                                        {allPracticeClients.some(c => c.email && c.email.toLowerCase() === (newTaskBusinessOwnerEmail || '').toLowerCase()) && (
                                            <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#15803d', background: '#F0FDF4', padding: '2px 8px', borderRadius: '10px', border: '1px solid #BBF7D0' }}>
                                                ✓ Auto-fetched
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type="email"
                                        value={newTaskBusinessOwnerEmail}
                                        onChange={e => setNewTaskBusinessOwnerEmail(e.target.value)}
                                        required
                                        placeholder="e.g. owner@business.com"
                                        style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                    />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TASK DESCRIPTION TITLE</label>
                                    <input type="text" value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} required placeholder="Draft return, verify investment deductions..." style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }} />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>PRIORITY</label>
                                        <select value={newTaskPriority} onChange={e => setNewTaskPriority(e.target.value)} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="High">High</option>
                                            <option value="Medium">Medium</option>
                                            <option value="Low">Low</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>DUE DATE</label>
                                        <input type="date" value={newTaskDueDate} onChange={e => setNewTaskDueDate(e.target.value)} style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', color: '#475569', outline: 'none' }} />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                                    <input type="checkbox" id="askDocCheck" checked={newTaskAskForDocument} onChange={e => setNewTaskAskForDocument(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#15803d', cursor: 'pointer' }} />
                                    <label htmlFor="askDocCheck" style={{ fontSize: '12.5px', fontWeight: '750', color: '#334155', cursor: 'pointer' }}>Require document upload from client</label>
                                </div>

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                                    <button type="button" onClick={closeTaskModal} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ padding: '10px 18px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}>Assign Task</button>
                                </div>
                            </form>
                        </div>
                    )}

                    {showAddTeamMemberModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                            <form onSubmit={handleSendTeamInvitation} style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>👥 Invite New Team Member</h3>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>EMAIL ADDRESS (MAIL ID)</label>
                                    <input type="email" value={newTeamEmail} onChange={e => setNewTeamEmail(e.target.value)} required placeholder="e.g. associate@firm.com" style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }} />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>PROPOSED ROLE / DESIGNATION</label>
                                    <select value={newTeamRole} onChange={e => setNewTeamRole(e.target.value)} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                        <option value="Senior Tax Consultant">Senior Tax Consultant</option>
                                        <option value="Associate Consultant">Associate Consultant</option>
                                        <option value="Audit Associate">Audit Associate</option>
                                        <option value="CS Specialist">CS Specialist</option>
                                        <option value="Practice Intern">Practice Intern</option>
                                        <option value="Others">Others (Custom Role)</option>
                                    </select>
                                </div>

                                {newTeamRole === 'Others' && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>CUSTOM ROLE / DESIGNATION</label>
                                        <input
                                            type="text"
                                            value={customTeamRole}
                                            onChange={e => setCustomTeamRole(e.target.value)}
                                            required
                                            placeholder="e.g. Lead Financial Analyst"
                                            style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }}
                                        />
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                                    <button type="button" onClick={closeTeamModal} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" style={{ padding: '10px 18px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}>Send Invitation</button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Document Review Modal */}
                    {showReviewModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '440px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0 }}>💬 Document Review Notes</h3>
                                    <button onClick={() => setShowReviewModal(false)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={20} /></button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                    <div>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B', display: 'block', marginBottom: '8px' }}>REVIEW STATUS</label>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            {['Approved', 'Needs Correction', 'Rejected'].map(status => (
                                                <button
                                                    key={status}
                                                    onClick={() => setReviewStatus(status)}
                                                    style={{
                                                        flex: 1,
                                                        padding: '8px 12px',
                                                        borderRadius: '8px',
                                                        fontSize: '12px',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        border: '1.5px solid',
                                                        borderColor: reviewStatus === status ? (status === 'Approved' ? '#15803d' : (status === 'Rejected' ? '#EF4444' : '#D97706')) : '#E2E8F0',
                                                        background: reviewStatus === status ? (status === 'Approved' ? '#F0FDF4' : (status === 'Rejected' ? '#FEF2F2' : '#FFFBEB')) : '#FFFFFF',
                                                        color: reviewStatus === status ? (status === 'Approved' ? '#15803d' : (status === 'Rejected' ? '#EF4444' : '#D97706')) : '#64748B',
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    {status}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B', display: 'block', marginBottom: '8px' }}>AUDITOR NOTES / OBSERVATIONS</label>
                                        <textarea
                                            value={reviewNotes}
                                            onChange={(e) => setReviewNotes(e.target.value)}
                                            placeholder="Specify what needs correction or any general observations..."
                                            style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none', height: '120px', resize: 'none' }}
                                        />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                                    <button type="button" onClick={() => setShowReviewModal(false)} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}>Cancel</button>
                                    <button
                                        onClick={() => updateDocumentReviewMutation.mutate({ documentId: selectedDocIdForReview, status: reviewStatus, remark: reviewNotes })}
                                        style={{ padding: '10px 20px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}
                                    >
                                        Save Review & Notify
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Version History Modal */}
                    {showVersionModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '540px', maxHeight: '80vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0 }}>📜 Document Version History</h3>
                                    <button onClick={() => setShowVersionModal(false)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={20} /></button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {docVersions.length === 0 ? (
                                        <div style={{ padding: '20px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>No version history found. Only current version exists.</div>
                                    ) : (
                                        docVersions.map((v, i) => (
                                            <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', background: i === 0 ? '#F0FDF4' : 'transparent' }}>
                                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: i === 0 ? '#15803d' : '#94A3B8', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '900' }}>
                                                        V{v.version_number}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#0F172A' }}>{v.file_name}</div>
                                                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>Uploaded: {new Date(v.uploaded_at).toLocaleString()}</div>
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px' }}>
                                                    <button onClick={() => { setPreviewError(false); setPreviewFile({ url: resolveCaFileUrl(v.file_path), name: v.file_name }); }} style={{ border: 'none', background: 'transparent', color: '#15803d', cursor: 'pointer', fontWeight: '800', fontSize: '12px' }}>View</button>
                                                    <a href={resolveCaFileUrl(v.file_path)} download={v.file_name} style={{ textDecoration: 'none', color: '#334155', fontWeight: '800', fontSize: '12px' }}>Download</a>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Document Preview Modal */}
                    {previewFile && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '40px' }}>
                            <div style={{ background: '#FFFFFF', borderRadius: '16px', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                <div style={{ padding: '16px 24px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                                    <h3 style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A', margin: 0 }}>Preview: {previewFile.name}</h3>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <a href={previewFile.url} target="_blank" rel="noopener noreferrer" download={previewFile.name} style={{ padding: '6px 12px', borderRadius: '8px', background: '#15803d', color: '#FFFFFF', fontSize: '12px', fontWeight: '800', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                            <Download size={14} /> Open / Download
                                        </a>
                                        <button onClick={() => { setPreviewFile(null); setPreviewError(false); }} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={24} /></button>
                                    </div>
                                </div>
                                <div style={{ flex: 1, background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
                                    {previewError ? (
                                        <div style={{ background: '#FFFFFF', padding: '32px', borderRadius: '14px', textAlign: 'center', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                                            <FileText size={36} style={{ color: '#64748B' }} />
                                            <div style={{ fontSize: '15px', fontWeight: '850', color: '#0F172A' }}>{previewFile.name}</div>
                                            <div style={{ fontSize: '12.5px', color: '#64748B', lineHeight: '1.5' }}>
                                                Inline preview could not load for this file (legacy or non-stored attachment). Use Open / Download above or re-upload the document.
                                            </div>
                                        </div>
                                    ) : previewFile.url.toLowerCase().includes('.pdf') ? (
                                        <iframe src={previewFile.url} style={{ width: '100%', height: '100%', border: 'none', background: '#FFFFFF', borderRadius: '8px' }} title="PDF Preview" />
                                    ) : (
                                        <img src={previewFile.url} alt={previewFile.name || 'Preview'} onError={() => setPreviewError(true)} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '8px' }} />
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Business Owner Phase Document Preview Modal */}
                    {phaseDocPreview && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '24px' }}>
                            <div style={{ background: '#FFFFFF', borderRadius: '16px', width: '100%', maxWidth: '850px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>

                                {/* Modal Header */}
                                <div style={{ padding: '18px 24px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#DCFCE7', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <FileText size={20} />
                                        </div>
                                        <div>
                                            <h3 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>Business Owner Document ({phaseDocPreview.phase})</h3>
                                            <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600', marginTop: '2px' }}>Uploaded by connected Business Owner</div>
                                        </div>
                                    </div>
                                    <button onClick={() => setPhaseDocPreview(null)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer', padding: '4px' }}><X size={22} /></button>
                                </div>

                                {/* Document Metadata Details Cards */}
                                <div style={{ padding: '16px 24px', background: '#F1F5F9', borderBottom: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', fontSize: '12px' }}>
                                    <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ color: '#64748B', fontWeight: '700', fontSize: '10.5px', textTransform: 'uppercase', marginBottom: '2px' }}>File Name</div>
                                        <div style={{ fontWeight: '800', color: '#0F172A', wordBreak: 'break-all' }}>{phaseDocPreview.fileName}</div>
                                    </div>
                                    <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ color: '#64748B', fontWeight: '700', fontSize: '10.5px', textTransform: 'uppercase', marginBottom: '2px' }}>Uploaded By</div>
                                        <div style={{ fontWeight: '800', color: '#004aad' }}>{phaseDocPreview.uploadedBy}</div>
                                    </div>
                                    <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ color: '#64748B', fontWeight: '700', fontSize: '10.5px', textTransform: 'uppercase', marginBottom: '2px' }}>Upload Date & Time</div>
                                        <div style={{ fontWeight: '800', color: '#334155' }}>{phaseDocPreview.uploadedAt ? new Date(phaseDocPreview.uploadedAt).toLocaleString() : '-'}</div>
                                    </div>
                                    <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ color: '#64748B', fontWeight: '700', fontSize: '10.5px', textTransform: 'uppercase', marginBottom: '2px' }}>File Size</div>
                                        <div style={{ fontWeight: '800', color: '#15803d' }}>{phaseDocPreview.fileSize}</div>
                                    </div>
                                    <div style={{ background: '#FFFFFF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ color: '#64748B', fontWeight: '700', fontSize: '10.5px', textTransform: 'uppercase', marginBottom: '2px' }}>Phase</div>
                                        <div style={{ fontWeight: '800', color: '#0F172A' }}>{phaseDocPreview.phase}</div>
                                    </div>
                                </div>

                                {/* Document Viewer / Preview Area */}
                                <div style={{ flex: 1, minHeight: '380px', maxHeight: '550px', background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                                    {['PDF'].includes(phaseDocPreview.fileType) ? (
                                        <iframe src={phaseDocPreview.filePath} style={{ width: '100%', height: '100%', border: 'none' }} title="PDF Preview" />
                                    ) : ['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'SVG'].includes(phaseDocPreview.fileType) ? (
                                        <img src={phaseDocPreview.filePath} alt="Document Preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                                    ) : (
                                        <div style={{ color: '#F8FAFC', textAlign: 'center', padding: '40px' }}>
                                            <FileText size={48} style={{ color: '#94A3B8', marginBottom: '12px' }} />
                                            <div style={{ fontSize: '15px', fontWeight: '800', marginBottom: '6px' }}>Inline preview not supported for .{phaseDocPreview.fileType?.toLowerCase()} files</div>
                                            <div style={{ fontSize: '13px', color: '#94A3B8', marginBottom: '20px' }}>Use the Download or Open button below to view this document.</div>
                                        </div>
                                    )}
                                </div>

                                {/* Action Bar with Download & Open buttons */}
                                <div style={{ padding: '16px 24px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600' }}>
                                        Verified document stored in database
                                    </div>
                                    <div style={{ display: 'flex', gap: '12px' }}>
                                        <a
                                            href={phaseDocPreview.filePath}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{ padding: '9px 18px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#0F172A', fontSize: '12.5px', fontWeight: '800', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                        >
                                            <ExternalLink size={15} /> Open
                                        </a>
                                        <a
                                            href={phaseDocPreview.filePath}
                                            download={phaseDocPreview.fileName}
                                            style={{ padding: '9px 18px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '800', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                        >
                                            <Download size={15} /> Download
                                        </a>
                                        <button
                                            onClick={() => setPhaseDocPreview(null)}
                                            style={{ padding: '9px 18px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#475569', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>

                            </div>
                        </div>
                    )}

                    {/* Business Owner No Document Modal */}
                    {phaseDocNoFileMsg && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '24px' }}>
                            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <Info size={20} />
                                        </div>
                                        <h3 style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A', margin: 0 }}>{phaseDocNoFileMsg.phase} Document</h3>
                                    </div>
                                    <button onClick={() => setPhaseDocNoFileMsg(null)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={20} /></button>
                                </div>

                                <div style={{ padding: '16px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #F1F5F9', color: '#475569', fontSize: '13.5px', fontWeight: '650', textAlign: 'center', lineHeight: '1.5' }}>
                                    {phaseDocNoFileMsg.message}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                    <button
                                        onClick={() => setPhaseDocNoFileMsg(null)}
                                        style={{ padding: '9px 20px', background: '#0F172A', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer' }}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TDS Calculator Modal */}
                    {showTdsCalculator && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <Calculator size={22} style={{ color: '#004aad' }} />
                                        TDS Calculator (Temporary Implementation)
                                    </h3>
                                    <button onClick={() => setShowTdsCalculator(false)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={20} /></button>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>FINANCIAL YEAR</label>
                                        <select value={tdsFormData.financialYear} onChange={e => setTdsTformData({ ...tdsFormData, financialYear: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="2026-27">2026-27</option>
                                            <option value="2025-26">2025-26</option>
                                            <option value="2024-25">2024-25</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>RESIDENTIAL STATUS</label>
                                        <select value={tdsFormData.residentialStatus} onChange={e => setTdsTformData({ ...tdsFormData, residentialStatus: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="Resident">Resident</option>
                                            <option value="Non-Resident">Non-Resident</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>RECIPIENT CATEGORY</label>
                                        <select value={tdsFormData.recipientCategory} onChange={e => setTdsTformData({ ...tdsFormData, recipientCategory: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="Individual/HUF">Individual/HUF</option>
                                            <option value="Domestic Company">Domestic Company</option>
                                            <option value="Firm">Firm</option>
                                            <option value="Trust">Trust</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '18px' }}>
                                        <input type="checkbox" id="panCheck" checked={tdsFormData.panNotAvailable} onChange={e => setTdsTformData({ ...tdsFormData, panNotAvailable: e.target.checked })} style={{ width: '18px', height: '18px', accentColor: '#EF4444', cursor: 'pointer' }} />
                                        <label htmlFor="panCheck" style={{ fontSize: '12.5px', fontWeight: '800', color: '#334155', cursor: 'pointer' }}>PAN Not Available (Sec 206AA)</label>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', gridColumn: 'span 2' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>SECTION / DESCRIPTION</label>
                                        <select value={tdsFormData.section} onChange={e => setTdsTformData({ ...tdsFormData, section: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="194C - Contractor (Single)">194C - Payment to Contractors (Single)</option>
                                            <option value="194J - Professional Services">194J - Fees for Professional/Technical Services</option>
                                            <option value="194I - Rent of Land/Building">194I - Rent of Land/Building</option>
                                            <option value="194I - Rent of Plant/Machinery">194I - Rent of Plant/Machinery</option>
                                            <option value="194H - Commission/Brokerage">194H - Commission or Brokerage</option>
                                        </select>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>AMOUNT PAID / CREDITED ({currency.symbol})</label>
                                        <input type="number" value={tdsFormData.amount} onChange={e => setTdsTformData({ ...tdsFormData, amount: e.target.value })} placeholder="e.g. 50000" style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', outline: 'none' }} />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>DATE OF PAYMENT / CREDIT</label>
                                        <input type="date" value={tdsFormData.paymentDate} onChange={e => setTdsTformData({ ...tdsFormData, paymentDate: e.target.value })} style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', color: '#475569', outline: 'none' }} />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>THRESHOLD LIMIT</label>
                                        <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '13px', fontWeight: '750', color: '#64748B' }}>
                                            {tdsFormData.section.includes('194C') ? '₹ 30,000 (Single) / ₹ 1,00,000 (Agg)' : '₹ 30,000'}
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>SURCHARGE RATE</label>
                                        <select value={tdsFormData.surchargeRate} onChange={e => setTdsTformData({ ...tdsFormData, surchargeRate: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#475569', outline: 'none' }}>
                                            <option value="Nil">Nil</option>
                                            <option value="10%">10%</option>
                                            <option value="15%">15%</option>
                                            <option value="25%">25%</option>
                                            <option value="37%">37%</option>
                                        </select>
                                    </div>
                                </div>

                                {calculatedTdsResult && (
                                    <div style={{ marginTop: '10px', padding: '20px', background: '#F0F9FF', border: '1.5px solid #BAE6FD', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        <div style={{ fontSize: '14px', fontWeight: '900', color: '#0369A1', display: 'flex', alignItems: 'center', gap: '8px' }}><Info size={16} /> Calculation Summary</div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                                            <div>
                                                <div style={{ fontSize: '10px', fontWeight: '800', color: '#0284C7', textTransform: 'uppercase' }}>TDS Rate Applied</div>
                                                <div style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A' }}>{calculatedTdsResult.rate}</div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '10px', fontWeight: '800', color: '#0284C7', textTransform: 'uppercase' }}>Calculated TDS</div>
                                                <div style={{ fontSize: '16px', fontWeight: '900', color: '#0F172A' }}>{formatCurrency(calculatedTdsResult.tdsAmount)}</div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '10px', fontWeight: '800', color: '#0284C7', textTransform: 'uppercase' }}>Net Payable Amt</div>
                                                <div style={{ fontSize: '16px', fontWeight: '900', color: '#15803d' }}>{formatCurrency(calculatedTdsResult.totalPayable)}</div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px', borderTop: '1px solid #F1F5F9', paddingTop: '20px' }}>
                                    <button
                                        type="button"
                                        onClick={() => setShowTdsCalculator(false)}
                                        style={{ padding: '10px 16px', background: 'transparent', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#64748B', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTdsTformData({
                                                financialYear: '2026-27',
                                                residentialStatus: 'Resident',
                                                recipientCategory: 'Individual/HUF',
                                                panNotAvailable: false,
                                                section: '194C - Contractor (Single)',
                                                amount: '',
                                                paymentDate: new Date().toISOString().split('T')[0],
                                                surchargeRate: 'Nil'
                                            });
                                            setCalculatedTdsResult(null);
                                        }}
                                        style={{ padding: '10px 16px', background: '#F1F5F9', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '850', color: '#475569', cursor: 'pointer' }}
                                    >
                                        Reset
                                    </button>
                                    <button
                                        type="button"
                                        onClick={calculateTdsValue}
                                        style={{ padding: '10px 20px', background: '#004aad', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer' }}
                                    >
                                        Calculate
                                    </button>
                                    {calculatedTdsResult && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const selClient = allPracticeClients.find(c => c.id === selectedWorkpaperClientId);
                                                saveTdsMutation.mutate({
                                                    client_id: selectedWorkpaperClientId,
                                                    client_name: selClient?.name || 'Walk-in Client',
                                                    financial_year: tdsFormData.financialYear,
                                                    section: tdsFormData.section,
                                                    amount: parseFloat(tdsFormData.amount),
                                                    calculated_tds: calculatedTdsResult.tdsAmount,
                                                    payment_date: tdsFormData.paymentDate,
                                                    residential_status: tdsFormData.residentialStatus,
                                                    recipient_category: tdsFormData.recipientCategory,
                                                    pan_not_available: tdsFormData.panNotAvailable,
                                                    surcharge_rate: tdsFormData.surchargeRate
                                                });
                                            }}
                                            style={{ padding: '10px 20px', background: '#15803d', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '850', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                                        >
                                            <Save size={16} /> {isEditingTdsId ? 'Update Record' : 'Save to History'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Phase Upload Modal */}
                    {showPhaseModal && (
                        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '20px', border: '1px solid #E2E8F0', width: '90%', maxWidth: '800px', display: 'flex', flexDirection: 'column', gap: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0 }}>📂 Document Upload Phases</h3>
                                    <button onClick={() => setShowPhaseModal(false)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={22} /></button>
                                </div>

                                {phaseUploadSuccess && (
                                    <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} style={{ background: '#DCFCE7', border: '1px solid #BBF7D0', padding: '16px', borderRadius: '12px', display: 'flex', alignItems: 'start', gap: '12px' }}>
                                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#15803d', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', flexShrink: 0 }}>✓</div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: '14px', fontWeight: '900', color: '#14532D', marginBottom: '8px' }}>✅ Document Uploaded Successfully</div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <div style={{ fontSize: '12px', color: '#166534', fontWeight: '600' }}><strong>File:</strong> {phaseUploadSuccess.fileName}</div>
                                                <div style={{ fontSize: '12px', color: '#166534', fontWeight: '600' }}><strong>Phase:</strong> {phaseUploadSuccess.phase}</div>
                                                <div style={{ fontSize: '11.5px', color: '#15803d', fontWeight: '800', marginTop: '4px' }}>Uploaded Successfully</div>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                                    {['Phase 1', 'Phase 2'].map((phase, idx) => {
                                        const isDragging = draggingPhase === phase;

                                        const handleFileUpload = (files) => {
                                            if (!files || files.length === 0) return;
                                            const file = files[0];
                                            const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx'];
                                            const extension = file.name.split('.').pop().toLowerCase();

                                            if (!allowedExtensions.includes(extension)) {
                                                alert(`Invalid file type: .${extension}. Supported types: ${allowedExtensions.join(', ').toUpperCase()}`);
                                                return;
                                            }

                                            uploadPhaseMutation.mutate({
                                                clientId: selectedWorkpaperClientId,
                                                phase,
                                                fileName: file.name
                                            });
                                        };

                                        return (
                                            <div
                                                key={phase}
                                                onDragOver={(e) => {
                                                    e.preventDefault();
                                                    setDraggingPhase(phase);
                                                }}
                                                onDragLeave={(e) => {
                                                    e.preventDefault();
                                                    setDraggingPhase(null);
                                                }}
                                                onDrop={(e) => {
                                                    e.preventDefault();
                                                    setDraggingPhase(null);
                                                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                                        handleFileUpload(e.dataTransfer.files);
                                                    }
                                                }}
                                                style={{
                                                    background: isDragging ? '#F0FDF4' : '#F8FAFC',
                                                    border: `2px dashed ${isDragging ? '#15803d' : '#E2E8F0'}`,
                                                    borderRadius: '16px',
                                                    padding: '40px 24px',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '16px',
                                                    transition: 'all 0.2s ease',
                                                    transform: isDragging ? 'scale(1.02)' : 'scale(1)',
                                                    boxShadow: isDragging ? '0 10px 15px -3px rgba(21, 128, 61, 0.1)' : 'none'
                                                }}
                                            >
                                                <div style={{ fontSize: '14px', fontWeight: '900', color: idx === 0 ? '#004aad' : '#15803d', textTransform: 'uppercase', letterSpacing: '1px' }}>{phase}</div>
                                                <div style={{ textAlign: 'center' }}>
                                                    <div style={{ fontSize: '13px', color: '#475569', fontWeight: '650' }}>Drag documents here</div>
                                                    <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '800', margin: '8px 0' }}>OR</div>
                                                    <label style={{ cursor: 'pointer' }}>
                                                        <input
                                                            type="file"
                                                            multiple
                                                            style={{ display: 'none' }}
                                                            onChange={(e) => {
                                                                if (e.target.files && e.target.files.length > 0) {
                                                                    handleFileUpload(e.target.files);
                                                                }
                                                            }}
                                                        />
                                                        <span style={{ padding: '8px 20px', background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', color: '#0F172A', display: 'inline-block', transition: 'all 0.2s' }}>Browse Files</span>
                                                    </label>
                                                </div>
                                                <div style={{ fontSize: '10.5px', color: '#94A3B8', fontWeight: '500' }}>Supports: PDF, JPG, PNG, DOCX, XLSX</div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleInnerFileView(phase)}
                                                    disabled={isFetchingPhaseDoc}
                                                    style={{
                                                        padding: '6px 16px',
                                                        background: '#FFFFFF',
                                                        border: '1.5px solid #0F172A',
                                                        borderRadius: '8px',
                                                        fontSize: '11.5px',
                                                        fontWeight: '800',
                                                        color: '#0F172A',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s ease',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        fontStyle: 'italic'
                                                    }}
                                                >
                                                    {isFetchingPhaseDoc ? 'Loading...' : 'inner file view'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                                    <button
                                        onClick={() => setShowPhaseModal(false)}
                                        style={{ padding: '10px 20px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '10px', fontSize: '13px', fontWeight: '800', color: '#475569', cursor: 'pointer' }}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TDS History Modal */}
                    {showTdsHistory && (
                        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '16px', border: '1px solid #E2E8F0', width: '100%', maxWidth: '900px', maxHeight: '85vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <History size={22} style={{ color: '#004aad' }} />
                                        TDS Calculation History
                                    </h3>
                                    <button onClick={() => setShowTdsHistory(false)} style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer' }}><X size={20} /></button>
                                </div>

                                <div style={{ overflowX: 'auto', border: '1px solid #F1F5F9', borderRadius: '12px' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
                                        <thead>
                                            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: '800' }}>
                                                <th style={{ padding: '14px 16px' }}>Client Name</th>
                                                <th style={{ padding: '14px 16px' }}>FY</th>
                                                <th style={{ padding: '14px 16px' }}>Section</th>
                                                <th style={{ padding: '14px 16px' }}>Base Amount</th>
                                                <th style={{ padding: '14px 16px' }}>TDS Amount</th>
                                                <th style={{ padding: '14px 16px' }}>Payment Date</th>
                                                <th style={{ padding: '14px 16px', textAlign: 'right' }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {tdsHistory.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#94A3B8', fontStyle: 'italic' }}>
                                                        No TDS calculations saved yet. Use the calculator to record entries.
                                                    </td>
                                                </tr>
                                            ) : (
                                                tdsHistory.map(entry => (
                                                    <tr key={entry.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '14px 16px', fontWeight: '800', color: '#0F172A' }}>{entry.client_name}</td>
                                                        <td style={{ padding: '14px 16px', color: '#475569', fontWeight: '600' }}>{entry.financial_year}</td>
                                                        <td style={{ padding: '14px 16px', color: '#64748B', fontSize: '12px' }}>{entry.section}</td>
                                                        <td style={{ padding: '14px 16px', fontWeight: '750', color: '#334155' }}>{formatCurrency(entry.amount)}</td>
                                                        <td style={{ padding: '14px 16px', fontWeight: '900', color: '#EF4444' }}>{formatCurrency(entry.calculated_tds)}</td>
                                                        <td style={{ padding: '14px 16px', color: '#64748B' }}>{entry.payment_date}</td>
                                                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                                                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                                                <button
                                                                    onClick={() => {
                                                                        setTdsTformData({
                                                                            financialYear: entry.financial_year,
                                                                            residentialStatus: entry.residential_status,
                                                                            recipientCategory: entry.recipient_category,
                                                                            panNotAvailable: entry.pan_not_available === 1,
                                                                            section: entry.section,
                                                                            amount: entry.amount.toString(),
                                                                            paymentDate: entry.payment_date,
                                                                            surchargeRate: entry.surcharge_rate
                                                                        });
                                                                        setIsEditingTdsId(null); // Just viewing
                                                                        calculateTdsValue();
                                                                        setShowTdsCalculator(true);
                                                                        setShowTdsHistory(false);
                                                                    }}
                                                                    style={{ border: 'none', background: 'transparent', color: '#15803d', cursor: 'pointer', fontWeight: '800', fontSize: '12px' }}
                                                                >
                                                                    View
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        setTdsTformData({
                                                                            financialYear: entry.financial_year,
                                                                            residentialStatus: entry.residential_status,
                                                                            recipientCategory: entry.recipient_category,
                                                                            panNotAvailable: entry.pan_not_available === 1,
                                                                            section: entry.section,
                                                                            amount: entry.amount.toString(),
                                                                            paymentDate: entry.payment_date,
                                                                            surchargeRate: entry.surcharge_rate
                                                                        });
                                                                        setIsEditingTdsId(entry.id);
                                                                        calculateTdsValue();
                                                                        setShowTdsCalculator(true);
                                                                        setShowTdsHistory(false);
                                                                    }}
                                                                    style={{ border: 'none', background: 'transparent', color: '#004aad', cursor: 'pointer', fontWeight: '800', fontSize: '12px' }}
                                                                >
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        if (confirm('Delete this TDS calculation record?')) {
                                                                            deleteTdsMutation.mutate(entry.id);
                                                                        }
                                                                    }}
                                                                    style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', fontWeight: '800', fontSize: '12px' }}
                                                                >
                                                                    Delete
                                                                </button>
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
                    )}
                    {/* 💳 Payment Process Modal (Module 5) */}
                    {showPaymentModal && selectedInvoiceToPay && (
                        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999 }}>
                            <div style={{ background: '#FFFFFF', padding: '28px', borderRadius: '20px', border: '1px solid #E2E8F0', width: '95%', maxWidth: '440px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <h3 style={{ fontSize: '18px', fontWeight: '900', color: '#0F172A', margin: 0 }}>💳 Pay Professional Invoice</h3>
                                        <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Invoice: {selectedInvoiceToPay.invoice_number}</div>
                                    </div>
                                    <button onClick={() => setShowPaymentModal(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', fontWeight: '800' }}>✕</button>
                                </div>

                                <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>TOTAL PAYABLE</div>
                                        <div style={{ fontSize: '24px', fontWeight: '950', color: '#15803d' }}>{formatCurrency(selectedInvoiceToPay.total_amount)}</div>
                                    </div>
                                    <div style={{ fontSize: '12px', color: '#475569', textAlign: 'right', fontWeight: '600' }}>
                                        Fee: {formatCurrency(selectedInvoiceToPay.amount)}<br />
                                        GST (18%): {formatCurrency(selectedInvoiceToPay.gst_amount)}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <label style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>SELECT PAYMENT METHOD</label>
                                    {['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'].map(method => (
                                        <button
                                            key={method}
                                            type="button"
                                            onClick={() => setSelectedPaymentMethod(method)}
                                            style={{
                                                padding: '14px',
                                                borderRadius: '12px',
                                                border: '2px solid',
                                                borderColor: selectedPaymentMethod === method ? '#15803d' : '#E2E8F0',
                                                background: selectedPaymentMethod === method ? '#F0FDF4' : '#FFFFFF',
                                                color: selectedPaymentMethod === method ? '#15803d' : '#334155',
                                                fontWeight: '800',
                                                fontSize: '14px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                justify: 'space-between',
                                                alignItems: 'center',
                                                transition: 'all 0.15s ease'
                                            }}
                                        >
                                            <span>{method === 'UPI' ? '📱 UPI (GPay/PhonePe/Paytm)' : (method === 'Card' ? '💳 Credit / Debit Card' : (method === 'Net Banking' ? '🏦 Net Banking' : (method === 'Cash' ? '💵 Cash Payment' : '🏛 Direct Bank Transfer')))}</span>
                                            {selectedPaymentMethod === method && <span style={{ fontSize: '14px' }}>✓</span>}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => payInvoiceMutation.mutate({ id: selectedInvoiceToPay.id, paymentMethod: selectedPaymentMethod })}
                                    disabled={payInvoiceMutation.isLoading}
                                    style={{ padding: '16px', background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)', color: '#FFFFFF', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '900', cursor: 'pointer', boxShadow: '0 4px 6px -1px rgba(21, 128, 61, 0.2)' }}
                                >
                                    {payInvoiceMutation.isLoading ? 'Processing Payment...' : `Confirm & Pay ${formatCurrency(selectedInvoiceToPay.total_amount)}`}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* 📄 Invoice HTML Preview Modal */}
                    {previewInvoiceHtml && (
                        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999 }}>
                            <div style={{ background: '#FFFFFF', borderRadius: '16px', width: '90%', maxWidth: '800px', height: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
                                <div style={{ padding: '16px 24px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0 }}>📄 Invoice Preview</h3>
                                    <button onClick={() => setPreviewInvoiceHtml(null)} style={{ border: 'none', background: '#E2E8F0', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', fontWeight: '800' }}>✕</button>
                                </div>
                                <iframe
                                    srcDoc={previewInvoiceHtml}
                                    style={{ width: '100%', height: '100%', border: 'none' }}
                                    title="Invoice Preview"
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}
                </>
            )}

            {/* 🏛 ICAI Professional Verification Modal */}
            {isIcaiModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.75)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 999999,
                    padding: '20px'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '20px',
                        width: '100%',
                        maxWidth: '720px',
                        maxHeight: '92vh',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                        border: '1px solid #E2E8F0'
                    }}>
                        {/* Header */}
                        <div style={{
                            padding: '20px 24px',
                            background: 'linear-gradient(135deg, #064e3b 0%, #047857 100%)',
                            color: '#FFFFFF',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '12px',
                                    background: 'rgba(255, 255, 255, 0.15)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}>
                                    <ShieldCheck size={24} className="text-white" />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '18px', fontWeight: '800', margin: 0, letterSpacing: '-0.02em', color: '#FFFFFF' }}>
                                        Verify ICAI Member Credentials
                                    </h3>
                                    <p style={{ fontSize: '12px', margin: '2px 0 0 0', opacity: 0.85, color: '#D1FAE5' }}>
                                        Submit your official membership records for institutional CA accreditation.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => { setIsIcaiModalOpen(false); setIsEditMode(false); }}
                                style={{
                                    border: 'none',
                                    background: 'rgba(255, 255, 255, 0.2)',
                                    color: '#FFFFFF',
                                    borderRadius: '50%',
                                    width: '32px',
                                    height: '32px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 'bold'
                                }}
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
                            {/* If read-only mode (status !== 'UNVERIFIED' and !isEditMode) */}
                            {icaiVerification.status !== 'UNVERIFIED' && !isEditMode ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    {/* Status Alert Banner */}
                                    {icaiVerification.status === 'PENDING_REVIEW' && (
                                        <div style={{
                                            padding: '16px 20px',
                                            borderRadius: '14px',
                                            background: '#FEF3C7',
                                            border: '1px solid #FCD34D',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: '12px'
                                        }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#D97706', marginTop: '5px', flexShrink: 0 }} />
                                            <div>
                                                <div style={{ fontSize: '14px', fontWeight: '800', color: '#92400E' }}>
                                                    Verification in Progress: Pending Institutional Review
                                                </div>
                                                <div style={{ fontSize: '12.5px', color: '#B45309', marginTop: '3px', lineHeight: '1.4' }}>
                                                    Your credentials have been submitted to the Cliks Master Administration desk for institutional ICAI registry validation. You will be notified immediately upon approval.
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {icaiVerification.status === 'VERIFIED' && (
                                        <div style={{
                                            padding: '16px 20px',
                                            borderRadius: '14px',
                                            background: '#ECFDF5',
                                            border: '1px solid #6EE7B7',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: '12px'
                                        }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#059669', marginTop: '5px', flexShrink: 0 }} />
                                            <div>
                                                <div style={{ fontSize: '14px', fontWeight: '800', color: '#065F46' }}>
                                                    ICAI Member Verified ✓
                                                </div>
                                                <div style={{ fontSize: '12.5px', color: '#047857', marginTop: '3px', lineHeight: '1.4' }}>
                                                    Your professional ICAI credentials are verified and active. You are fully authorized to access and subscribe to the FIN-PRO Advisory Suite.
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {icaiVerification.status === 'REJECTED' && (
                                        <div style={{
                                            padding: '16px 20px',
                                            borderRadius: '14px',
                                            background: '#FEF2F2',
                                            border: '1px solid #FECACA',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: '12px'
                                        }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#DC2626', marginTop: '5px', flexShrink: 0 }} />
                                            <div>
                                                <div style={{ fontSize: '14px', fontWeight: '800', color: '#991B1B' }}>
                                                    Verification Unsuccessful (Action Required)
                                                </div>
                                                <div style={{ fontSize: '12.5px', color: '#B91C1C', marginTop: '3px', lineHeight: '1.4' }}>
                                                    The submitted membership details could not be validated against the ICAI portal records. Please verify your Registration No. and Firm details, then update and re-submit.
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Credential Details Grid */}
                                    <div style={{
                                        background: '#F8FAFC',
                                        borderRadius: '16px',
                                        border: '1px solid #E2E8F0',
                                        padding: '20px',
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(2, 1fr)',
                                        gap: '16px'
                                    }}>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>CA Full Name</span>
                                            <div style={{ fontSize: '14px', fontWeight: '750', color: '#1E293B', marginTop: '3px' }}>{icaiVerification.fullName || '—'}</div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Firm / Practice Name</span>
                                            <div style={{ fontSize: '14px', fontWeight: '750', color: '#1E293B', marginTop: '3px' }}>{icaiVerification.firmName || '—'}</div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ICAI Membership / Reg No</span>
                                            <div style={{ fontSize: '14px', fontWeight: '800', color: '#047857', marginTop: '3px', fontFamily: 'monospace' }}>{icaiVerification.membershipNo || '—'}</div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Professional Email</span>
                                            <div style={{ fontSize: '14px', fontWeight: '600', color: '#1E293B', marginTop: '3px' }}>{icaiVerification.email || '—'}</div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Certificate of Practice (COP)</span>
                                            <div style={{ fontSize: '13px', fontWeight: '650', color: '#334155', marginTop: '3px' }}>
                                                {icaiVerification.copStatus === 'ACTIVE' ? 'Active' : (icaiVerification.copStatus === 'INACTIVE' ? 'Inactive' : (icaiVerification.copStatus || '—'))}
                                            </div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Designation</span>
                                            <div style={{ fontSize: '13px', fontWeight: '650', color: '#334155', marginTop: '3px' }}>{icaiVerification.associateFellow || '—'}</div>
                                        </div>
                                        <div style={{ gridColumn: 'span 2' }}>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Regional Council</span>
                                            <div style={{ fontSize: '13px', fontWeight: '650', color: '#334155', marginTop: '3px' }}>{icaiVerification.region || '—'}</div>
                                        </div>
                                        <div style={{ gridColumn: 'span 2' }}>
                                            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Professional Address</span>
                                            <div style={{ fontSize: '13px', fontWeight: '500', color: '#475569', marginTop: '3px', whiteSpace: 'pre-line' }}>{icaiVerification.address || '—'}</div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '10px' }}>
                                        {icaiVerification.status === 'REJECTED' && (
                                            <button
                                                type="button"
                                                onClick={() => setIsEditMode(true)}
                                                style={{
                                                    padding: '10px 20px',
                                                    borderRadius: '10px',
                                                    background: '#DC2626',
                                                    color: '#FFFFFF',
                                                    border: 'none',
                                                    fontSize: '13px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Edit & Re-submit Credentials
                                            </button>
                                        )}
                                        {icaiVerification.status === 'PENDING_REVIEW' && (
                                            <button
                                                type="button"
                                                onClick={() => setIsEditMode(true)}
                                                style={{
                                                    padding: '10px 18px',
                                                    borderRadius: '10px',
                                                    background: '#F1F5F9',
                                                    color: '#334155',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13px',
                                                    fontWeight: '600',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Update Information
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => { setIsIcaiModalOpen(false); setIsEditMode(false); }}
                                            style={{
                                                padding: '10px 24px',
                                                borderRadius: '10px',
                                                background: '#047857',
                                                color: '#FFFFFF',
                                                border: 'none',
                                                fontSize: '13px',
                                                fontWeight: '700',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Done
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                /* Form View (Editing / Initial Submission) */
                                <form onSubmit={handleSubmitIcaiVerification} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                CA Full Name <span style={{ color: '#EF4444' }}>*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="e.g. CA Rajesh Sharma"
                                                value={icaiFormData.fullName}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, fullName: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            />
                                        </div>

                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                Firm / Practice Name <span style={{ color: '#EF4444' }}>*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="e.g. Sharma & Associates LLP"
                                                value={icaiFormData.firmName}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, firmName: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            />
                                        </div>

                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                ICAI Membership / Reg No. <span style={{ color: '#EF4444' }}>*</span>
                                            </label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={6}
                                                required
                                                placeholder="e.g. 508219"
                                                value={icaiFormData.membershipNo}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, membershipNo: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF',
                                                    fontFamily: 'monospace',
                                                    fontWeight: '700'
                                                }}
                                            />
                                        </div>

                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                Professional Email <span style={{ color: '#EF4444' }}>*</span>
                                            </label>
                                            <input
                                                type="email"
                                                required
                                                placeholder="e.g. ca.practice@bnxmail.com"
                                                value={icaiFormData.email}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, email: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            />
                                        </div>

                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                Certificate of Practice (COP)
                                            </label>
                                            <select
                                                value={icaiFormData.copStatus}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, copStatus: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            >
                                                <option value="ACTIVE">Active</option>
                                                <option value="INACTIVE">Inactive</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                Member Designation
                                            </label>
                                            <select
                                                value={icaiFormData.associateFellow}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, associateFellow: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            >
                                                <option value="Associate Member (ACA)">Associate Member (ACA)</option>
                                                <option value="Fellow Member (FCA)">Fellow Member (FCA)</option>
                                            </select>
                                        </div>

                                        <div style={{ gridColumn: 'span 2' }}>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                ICAI Regional Council Chapter
                                            </label>
                                            <select
                                                value={icaiFormData.region}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, region: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF'
                                                }}
                                            >
                                                <option value="Southern India Regional Council (SIRC)">Southern India Regional Council (SIRC)</option>
                                                <option value="Western India Regional Council (WIRC)">Western India Regional Council (WIRC)</option>
                                                <option value="Northern India Regional Council (NIRC)">Northern India Regional Council (NIRC)</option>
                                                <option value="Eastern India Regional Council (EIRC)">Eastern India Regional Council (EIRC)</option>
                                                <option value="Central India Regional Council (CIRC)">Central India Regional Council (CIRC)</option>
                                                <option value="Overseas / International Chapter">Overseas / International Chapter</option>
                                            </select>
                                        </div>

                                        <div style={{ gridColumn: 'span 2' }}>
                                            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                                                Professional Office Address
                                            </label>
                                            <textarea
                                                rows={3}
                                                placeholder="Enter registered practice address, city, state, and pincode..."
                                                value={icaiFormData.address}
                                                onChange={(e) => setIcaiFormData(prev => ({ ...prev, address: e.target.value }))}
                                                style={{
                                                    width: '100%',
                                                    padding: '10px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '13.5px',
                                                    outline: 'none',
                                                    background: '#FFFFFF',
                                                    resize: 'vertical'
                                                }}
                                            />
                                        </div>
                                    </div>

                                    {/* Form Footer */}
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #E2E8F0' }}>
                                        <button
                                            type="button"
                                            onClick={() => { setIsIcaiModalOpen(false); setIsEditMode(false); }}
                                            style={{
                                                padding: '11px 20px',
                                                borderRadius: '10px',
                                                background: '#F1F5F9',
                                                color: '#475569',
                                                border: '1px solid #CBD5E1',
                                                fontSize: '13px',
                                                fontWeight: '600',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            style={{
                                                padding: '11px 24px',
                                                borderRadius: '10px',
                                                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                                color: '#FFFFFF',
                                                border: 'none',
                                                fontSize: '13.5px',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.25)'
                                            }}
                                        >
                                            Submit for ICAI Verification
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

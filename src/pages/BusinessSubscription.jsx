import React, { useState, useEffect } from 'react';
import { 
    CreditCard, 
    Check, 
    CheckCheck,
    ArrowRight,
    Zap, 
    ShieldCheck, 
    Award, 
    Crown, 
    History, 
    ArrowUpRight, 
    Download, 
    Calendar,
    Sparkles,
    Globe,
    User,
    Home,
    FileText,
    Receipt,
    Package,
    Users,
    UserCheck,
    UserPlus,
    BookOpen,
    FileCheck,
    Layers,
    Settings,
    Code,
    Link,
    Smartphone,
    Headphones,
    CheckCircle2,
    ShieldAlert,
    Store,
    ChevronDown,
    ChevronUp,
    Search,
    ShoppingBag,
    BarChart3,
    Wallet,
    HelpCircle,
    Lock,
    ExternalLink,
    PercentCircle,
    TrendingUp,
    PlusCircle,
    Filter
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import { useCurrency, useAuth } from '../context';
import { caService, profileService } from '../services';
import { 
    FULL_SUBSCRIPTION_MATRIX, 
    CLIKS_OPTIONAL_ADDONS, 
    ZOHO_CLIKS_COMPARISON 
} from '../data/subscriptionMatrixData';

const BusinessSubscription = () => {
    const navigate = useNavigate();
    const { currency, formatCurrency } = useCurrency();
    const { user, selectedPlan: selectedTier, changePlan, startTrial, planDaysRemaining } = useAuth();
    const [activeCategory, setActiveCategory] = useState('business');
    const [betaSubCategory, setBetaSubCategory] = useState('investor'); 
    const [isProcessing, setIsProcessing] = useState(false);
    const [trialStarting, setTrialStarting] = useState(false);
    const [trialConfig, setTrialConfig] = useState({ default_trial_days: 15, trial_enabled: true });
    const [firmMembersCount, setFirmMembersCount] = useState(3);
    const [showIcaiGuardModal, setShowIcaiGuardModal] = useState(false);

    useEffect(() => {
        profileService.getTrialConfig()
            .then((res) => {
                const cfg = res?.data || res;
                if (cfg && (cfg.default_trial_days || cfg.trial_enabled !== undefined)) {
                    setTrialConfig({
                        default_trial_days: parseInt(cfg.default_trial_days || 15, 10),
                        trial_enabled: cfg.trial_enabled !== false && cfg.trial_enabled !== 'false'
                    });
                }
            })
            .catch(() => {});
    }, []);

    const handleStartTrial = async () => {
        try {
            setTrialStarting(true);
            await startTrial();
            alert(`Trial Period activated! All features are unlocked for ${trialConfig.default_trial_days} days.`);
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Unable to activate Trial Period.');
        } finally {
            setTrialStarting(false);
        }
    };

    // Zoho Books-style Matrix States
    const [featureSearch, setFeatureSearch] = useState('');
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
    const [expandedCategories, setExpandedCategories] = useState(() => {
        const init = {};
        FULL_SUBSCRIPTION_MATRIX.forEach(cat => { init[cat.id] = true; });
        return init;
    });

    const toggleCategory = (catId) => {
        setExpandedCategories(prev => ({ ...prev, [catId]: !prev[catId] }));
    };

    const expandAllCategories = () => {
        const allOpen = {};
        FULL_SUBSCRIPTION_MATRIX.forEach(cat => { allOpen[cat.id] = true; });
        setExpandedCategories(allOpen);
    };

    const collapseAllCategories = () => {
        const allClosed = {};
        FULL_SUBSCRIPTION_MATRIX.forEach(cat => { allClosed[cat.id] = false; });
        setExpandedCategories(allClosed);
    };

    const getCategoryIcon = (iconName) => {
        switch (iconName) {
            case 'Layers': return <Layers size={18} />;
            case 'FileCheck': return <FileCheck size={18} />;
            case 'BarChart3': return <BarChart3 size={18} />;
            case 'ShoppingBag': return <ShoppingBag size={18} />;
            case 'FileText': return <FileText size={18} />;
            case 'Receipt': return <Receipt size={18} />;
            case 'Package': return <Package size={18} />;
            case 'Store': return <Store size={18} />;
            case 'Users': return <Users size={18} />;
            case 'Wallet': return <Wallet size={18} />;
            default: return <ShieldCheck size={18} />;
        }
    };

    const handleUpgrade = async (tier) => {
        if (tier.name === selectedTier) return;

        // Institutional ICAI Verification Guard for FIN-PRO Suite
        const isFinProTier = (tier.name && tier.name.startsWith('Fin-Pro')) || activeCategory === 'ca';
        if (isFinProTier) {
            try {
                const icaiRes = await caService.getIcaiVerification();
                const icai = icaiRes?.data || icaiRes;
                if (!icai || icai.status !== 'VERIFIED') {
                    setShowIcaiGuardModal(true);
                    return;
                }
            } catch (e) {
                setShowIcaiGuardModal(true);
                return;
            }
        }
        
        let amt = tier.priceAnnually || tier.price;
        if (tier.name === 'Fin-Pro Firm') {
            amt = 1499 + Math.max(0, firmMembersCount - 3) * 299;
        }
        
        try {
            setIsProcessing(true);
            const generatedOrderId = `SUB_${Date.now()}_${Math.floor(Math.random() * 999)}`;
            let paymentSessionId = null;

            const backendData = await apiClient.post('/payments/create-order', {
                amount: amt,
                orderId: generatedOrderId,
                currency: currency?.code || 'INR'
            });

            if (backendData && backendData.data && backendData.data.payment_session_id) {
                paymentSessionId = backendData.data.payment_session_id;
            } else {
                throw new Error("Malformed session received from server cluster.");
            }

            const mode = backendData?.data?.mode || backendData?.data?.cf_environment || (window.location.hostname.includes('cliksbusiness.com') || window.location.hostname.includes('cliks.beta-softnet.com') ? 'production' : 'sandbox');
            const cashfree = await load({ mode });

            const result = await cashfree.checkout({
                paymentSessionId: paymentSessionId,
                redirectTarget: "_modal"
            });
            
            if (result.error) {
                alert("Gateway Interrupted: " + result.error.message);
            } else {
                await changePlan(tier.name);
            }

        } catch (err) {
            console.warn("[CASHFREE GATEWAY LOGGER]:", err.message);
            const shouldSimulate = await customConfirm(
                `🚨 [CASHFREE GATEWAY ERROR]\n\n` +
                `Transaction Handshake Failed: ${err.message}\n\n` +
                `Would you like to simulate a SUCCESSFUL Gateway callback anyway to test UI loading logic?`
            );

            if (shouldSimulate) {
                await changePlan(tier.name);
                alert(`Successfully simulated upgrade to ${tier.name}!`);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const allTiers = {
        business: [
            {
                name: 'Micro Plan',
                priceAnnually: 3000,
                originalPrice: 4999,
                desc: 'Micro subscription for single-branch stores & small enterprises.',
                icon: Store,
                color: '#059669',
                badge: 'Tier 1: Micro (₹250/mo)',
                features: [
                    '1 Branch / Godown',
                    '1,000 Sales Invoices & 1,000 Bills / year',
                    '1,000 Active Stock SKUs',
                    '100 Customers CRM & 50 Vendors',
                    '1 GB Cloud Storage Tracker',
                    'Full Billing & Purchases Dashboards',
                    'POS Checkout (PDF Only) & Hold/Split Payments',
                    'Custom Chart of Accounts & Item-wise Expenses'
                ]
            },
            {
                name: 'Starter Plan',
                priceAnnually: 6996,
                originalPrice: 9999,
                desc: 'Ideal for emerging single-branch retail & growing SMBs.',
                icon: ShieldCheck,
                color: '#16A34A',
                badge: 'Tier 2: Starter (₹583/mo)',
                features: [
                    '2 Sub IDs / Roles & 1 Branch',
                    '5,000 Invoices & 5,000 Bills / year',
                    '5,000 Active Stock SKUs & 1,000 Customers',
                    '2 Staff (HR Profiles, Attendance & Shifts)',
                    'Live E-Invoicing (5/day) & E-Way Bills (2/day)',
                    'P&L Statements, GST Day Book & Tax Summary',
                    '5 GB Cloud Storage & Monthly Auto-Backup',
                    'POS 1 Counter Thermal Printing (1 Format)'
                ]
            },
            {
                name: 'Standard Plan',
                priceAnnually: 10788,
                originalPrice: 15999,
                desc: 'Designed for multi-branch retail, full PO workflows & automated compliance.',
                icon: Award,
                color: '#2563EB',
                badge: 'Tier 3: Standard (₹899/mo)',
                features: [
                    '5 Sub IDs / Roles & 2 Branches (Toggle)',
                    '10,000 Invoices & 10,000 Bills / year',
                    '10,000 Active Stock SKUs & 5,000 Customers',
                    '5 Staff (HR Database & Automated Payroll)',
                    'Live E-Invoicing (10/day) & E-Way Bills (3/day)',
                    'Full Statements (P&L + Balance Sheet) & BRS',
                    'Delivery Challan & Loyalty Points Tracking',
                    '10 GB Cloud Storage & Weekly Auto-Backup',
                    'POS 2 Counters (2 Thermal Formats)',
                    '1 Godown / Warehouse & Price Lists'
                ]
            },
            {
                name: 'Growth Plan',
                priceAnnually: 17988,
                originalPrice: 24999,
                desc: 'Built for scaling businesses and multi-site operations.',
                icon: Zap,
                color: '#064E3B',
                badge: 'Tier 4: Growth (₹1,499/mo)',
                features: [
                    '10 Sub IDs / Roles & 5 Branches (Toggle)',
                    '25,000 Invoices & 25,000 Bills / year',
                    '50,000 Products & 15,000 Customers',
                    '25 Staff (Advanced HR & Payroll)',
                    'Live E-Invoicing (20/day) & E-Way Bills (5/day)',
                    '5 Godowns & Multi-Tier Landed Cost',
                    'API & Webhooks Access',
                    '20 GB Cloud Storage & Daily Auto-Backup',
                    'POS 5 Counters + Basic Kiosk Mode'
                ]
            },
            {
                name: 'Elite Suite',
                priceAnnually: 29988,
                originalPrice: 39999,
                desc: 'Absolute control for national distribution networks.',
                icon: Crown,
                color: '#0D9488',
                badge: 'Tier 5: Elite (₹2,499/mo)',
                features: [
                    '20 Sub IDs / Roles & 15 Branches',
                    '100,000 Invoices & 100,000 Bills / year',
                    'Unlimited Active Stock SKUs & 25,000 Customers',
                    '100 Staff (HR & Full Sync Payroll)',
                    'Live E-Invoicing (30/day) & E-Way Bills (10/day)',
                    '10 Godowns & Full White-Labeling',
                    '50 GB Cloud Storage & Daily Auto-Backup',
                    'POS 15 Counters + Customizable Kiosk Mode'
                ]
            }
        ],
        ca: [
            {
                name: 'Fin-Pro Solo',
                price: 799,
                originalPrice: 1199,
                desc: 'Perfect for solo practitioners and independent auditors.',
                icon: ShieldCheck,
                color: '#1E3A8A',
                badge: 'Solo',
                period: 'month',
                features: [
                    'Manage up to 25 Active Client Ledgers',
                    'Standard Multi-Client GST/ITR Reporting',
                    'Direct Auditing & Daybook Verification Logs',
                    'Automated Exporting to CSV/Excel formats',
                    'Priority Email Support'
                ]
            },
            {
                name: 'Fin-Pro Firm',
                price: 1499,
                originalPrice: 2499,
                desc: 'Designed for scaling accounting firms and collaborative auditing teams.',
                icon: Zap,
                color: '#2563EB',
                badge: 'Firm Upgrade',
                period: 'month',
                features: [
                    'Manage Unlimited Active Client Ledgers',
                    'Custom White-Labeled Client Report Generation',
                    '3 Team Members included by default',
                    'Additional members at just ₹299/month each',
                    'Live Chat Support & Direct API Sandbox Access'
                ]
            }
        ],
        betaclub_investor: [
            {
                name: 'Basic Investor',
                price: 999,
                originalPrice: 1499,
                desc: 'Access curated startup directories with a limit of 20 pitches.',
                icon: ShieldCheck,
                color: '#7C3AED',
                badge: '20 Pitches',
                period: 'month',
                features: [
                    'Access up to 20 startup pitches',
                    'Filter pitches by industry and funding goal',
                    'Direct contact channels with verified founders',
                    'Real-time notifications for newly listed ventures'
                ]
            },
            {
                name: 'Pro Investor',
                price: 1999,
                originalPrice: 2999,
                desc: 'Expanded access for active investors with a limit of 50 pitches.',
                icon: Zap,
                color: '#6D28D9',
                badge: '50 Pitches',
                period: 'month',
                features: [
                    'Access up to 50 startup pitches',
                    'Direct contact details for startup listings',
                    'Interactive deal rooms & shared pitch folders',
                    '1-on-1 deal flow consultations with steering team'
                ]
            }
        ],
        betaclub_product: [
            {
                name: 'Monthly Innovator',
                price: 499,
                originalPrice: 699,
                desc: 'Monthly access for founders seeking foundational product testing.',
                icon: ShieldCheck,
                color: '#EC4899',
                badge: 'Monthly',
                period: 'month',
                features: [
                    'Early access to new platform updates',
                    'Standard community mastermind forum access',
                    'List active roadmaps/pitches in the Deal Marketplace',
                    'Standard investor-ready pitch templates'
                ]
            },
            {
                name: 'Yearly Founder',
                price: 4999,
                originalPrice: 5988,
                desc: 'Annual sovereign tier with lifetime fee freeze and VIP gala entry.',
                icon: Crown,
                color: '#BE185D',
                badge: 'Yearly',
                period: 'year',
                features: [
                    'All features of Monthly Innovator tier',
                    'Unlimited active roadmaps/pitches in the Marketplace',
                    'Featured homepage and dashboard spotlight placement',
                    'VIP reserved seat at the Annual Founder\'s Gala',
                    'Lifetime subscription fee freeze guarantee'
                ]
            }
        ]
    };

    const getDynamicInvoices = () => {
        if (!user || !user.tier || user.tier === 'Free Plan') return [];
        
        let amount = 0;
        for (const cat in allTiers) {
            const match = allTiers[cat].find(t => t.name === user.tier);
            if (match) {
                amount = match.priceAnnually || match.price;
                break;
            }
        }

        const billingDate = user.updated_at ? new Date(user.updated_at) : new Date();

        return [
            { 
                id: `INV-${billingDate.getFullYear()}-${String(billingDate.getMonth() + 1).padStart(2, '0')}${Math.floor(Math.random() * 90) + 10}`, 
                date: billingDate.toISOString().split('T')[0], 
                tier: user.tier, 
                amount: amount, 
                status: 'Paid', 
                method: 'Cashfree PG' 
            }
        ];
    };

    const invoices = getDynamicInvoices();

    const getRenewalDetails = () => {
        let foundTier = null;
        for (const cat of Object.keys(allTiers)) {
            const match = allTiers[cat].find(t => t.name === selectedTier);
            if (match) {
                foundTier = { ...match, category: cat };
                break;
            }
        }
        if (!foundTier) {
            if (selectedTier === 'Trial Plan') {
                return {
                    price: 0,
                    desc: 'Trial Period is active — all Business ERP features are unlocked. Automatically switches to Free Plan once the trial ends.',
                    gradient: 'linear-gradient(135deg, #0F766E 0%, #0F172A 100%)',
                    color: '#0F766E'
                };
            }
            if (selectedTier === 'Free Plan') {
                return {
                    price: 0,
                    desc: user?.trial_expired
                        ? 'Your Trial Period has ended and your account transitioned to the Free Plan. Upgrade below to restore full features.'
                        : 'You are currently on the Free Plan. Activate your Trial Period or upgrade to a paid plan below.',
                    gradient: 'linear-gradient(135deg, #334155 0%, #0F172A 100%)',
                    color: '#475569'
                };
            }
            return {
                price: 6999,
                desc: 'Your workspace is configured with high-performance ERP pipelines. All accounting, inventory, and HR modules are fully active.',
                gradient: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                color: '#1B6B3A'
            };
        }
        
        let desc = '';
        let gradient = '';
        if (foundTier.category === 'business') {
            desc = `Your workspace is configured with high-performance ERP pipelines under the Business ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)';
        } else if (foundTier.category === 'ca') {
            desc = `Your workspace is configured under the FIN-PRO ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 100%)';
        } else if (foundTier.category === 'betaclub_investor') {
            desc = `Your workspace is configured with exclusive investor network pipelines under the Beta Club (Investor) ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)';
        } else {
            desc = `Your workspace is configured with high-exposure roadmap channels under the Beta Club (Products & Ideas) ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)';
        }
        
        let calculatedPrice = foundTier.priceAnnually || foundTier.price;
        if (foundTier.name === 'Fin-Pro Firm') {
            calculatedPrice = 1499 + Math.max(0, firmMembersCount - 3) * 299;
        }
        
        return {
            price: calculatedPrice,
            desc: desc,
            gradient: gradient,
            color: foundTier.color
        };
    };

    const renewal = getRenewalDetails();

    const comparisonRows = [
        { feature: 'Sub IDs / Roles', icon: User, micro: '❌ Locked', starter: '2 IDs', standard: '5 IDs', growth: '10', elite: '20' },
        { feature: 'Branches / Showrooms', icon: Home, micro: '1 Branch', starter: '1 Branch', standard: '2 Branches', growth: '5 Branches', elite: '15 Branches' },
        { feature: 'Invoices per year', icon: FileText, micro: '1,000', starter: '5,000', standard: '10,000', growth: '25,000', elite: '100,000' },
        { feature: 'Bills / Expenses per year', icon: Receipt, micro: '1,000', starter: '5,000', standard: '10,000', growth: '25,000', elite: '100,000' },
        { feature: 'Products / Items (SKUs)', icon: Package, micro: '1,000', starter: '5,000', standard: '10,000', growth: '50,000', elite: 'Unlimited' },
        { feature: 'Customers (CRM)', icon: Users, micro: '100', starter: '1,000', standard: '5,000', growth: '15,000', elite: '25,000' },
        { feature: 'Vendors / Suppliers', icon: UserCheck, micro: '50', starter: 'Basic', standard: 'Advance + Terms', growth: 'Advance', elite: 'Advance' },
        { feature: 'Staff (HR & Payroll)', icon: UserPlus, micro: '❌', starter: '2 Staff', standard: '5 Staff', growth: '25 Staff', elite: '100 Staff' },
        { feature: 'Live E-Invoicing (IRN/QR)', icon: FileCheck, micro: '❌', starter: '5/day (150/mo)', standard: '10/day (300/mo)', growth: '20/day', elite: '30/day' },
        { feature: 'Live E-Way Bills', icon: FileCheck, micro: '❌', starter: '2/day (60/mo)', standard: '3/day (90/mo)', growth: '5/day', elite: '10/day' },
        { feature: 'Accounting & Statements', icon: BookOpen, micro: 'Basic (COA)', starter: 'P&L Only', standard: 'Full Statements', growth: 'Full Statements', elite: 'Full + Branch' },
        { feature: 'GST Day Book & Reports', icon: FileCheck, micro: '❌', starter: 'Offline CSV/PDF', standard: 'GSTR-1 & 3B', growth: 'GSTR-1, 2B, 3B', elite: 'Full + JSON' },
        { feature: 'Delivery Challan', icon: FileText, micro: '❌', starter: '❌', standard: '✅', growth: '✅', elite: '✅' },
        { feature: 'Loyalty Points Tracker', icon: Award, micro: '❌', starter: '❌', standard: 'Basic Tracking', growth: 'Auto-Redeem', elite: 'Advanced Rules' },
        { feature: 'Audit Center', icon: ShieldAlert, micro: '❌', starter: '❌', standard: 'Basic Auditor Role', growth: 'Locking', elite: 'Full Audit Log' },
        { feature: 'Warehouse / Godown', icon: Layers, micro: '❌', starter: '❌', standard: '1 Godown', growth: '5 Godowns', elite: '10 Godowns' },
        { feature: 'POS Checkout', icon: Store, micro: 'Basic (PDF)', starter: '1 Counter (Thermal)', standard: '2 Counters', growth: '5 Counters', elite: '15 Counters' },
        { feature: 'Cloud Storage', icon: Download, micro: '1 GB', starter: '5 GB', standard: '10 GB', growth: '20 GB', elite: '50 GB' },
        { feature: 'Auto Backup', icon: Calendar, micro: '❌', starter: 'Monthly', standard: 'Weekly', growth: 'Daily', elite: 'Daily' },
        { feature: 'API / Webhooks', icon: Code, micro: '❌', starter: '❌', standard: '❌', growth: '✅', elite: '✅' },
        { feature: 'White-label Invoices', icon: Link, micro: '❌', starter: '❌', standard: '❌', growth: '✅', elite: '✅' },
        { feature: 'Data Export / Reports', icon: Download, micro: 'Limited (2-3/cat)', starter: 'Available (3-5/cat)', standard: 'Available (4-8/cat)', growth: 'Advanced', elite: 'Full Export' },
        { feature: 'Mobile App', icon: Smartphone, micro: '✅', starter: '✅', standard: '✅', growth: '✅', elite: '✅' },
        { feature: 'Support', icon: Headphones, micro: 'Email Support', starter: 'Email & Chat Support', standard: 'Priority Email & Chat', growth: 'VIP 24/7 Email Chat', elite: 'VIP 24/7 Email Chat' }
    ];

    const renderCellValue = (val) => {
        if (!val) return <span style={{ color: '#94A3B8' }}>-</span>;
        const strVal = String(val).trim();

        // Locked / Excluded values
        if (strVal.includes('❌') || strVal.toLowerCase().includes('locked') || strVal.toLowerCase().includes('excluded')) {
            const cleanText = strVal.replace(/❌/g, '').replace(/Locked/gi, '').replace(/Excluded/gi, '').trim();
            return (
                <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.25rem', 
                    padding: '0.2rem 0.55rem', 
                    borderRadius: '8px', 
                    background: 'rgba(239, 68, 68, 0.08)', 
                    color: '#DC2626', 
                    fontSize: '0.78rem', 
                    fontWeight: '700',
                    border: '1px solid rgba(239, 68, 68, 0.2)'
                }}>
                    <Lock size={12} strokeWidth={2.5} />
                    <span>{cleanText || 'Locked'}</span>
                </span>
            );
        }

        // Unlimited values
        if (strVal.toLowerCase().includes('unlimited')) {
            return (
                <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.25rem', 
                    padding: '0.25rem 0.65rem', 
                    borderRadius: '8px', 
                    background: 'linear-gradient(135deg, #10B981, #059669)', 
                    color: '#FFFFFF', 
                    fontSize: '0.78rem', 
                    fontWeight: '800',
                    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)'
                }}>
                    <Sparkles size={12} />
                    <span>{strVal}</span>
                </span>
            );
        }

        // Available / Yes / Check values
        if (strVal === '✅' || strVal.toLowerCase() === 'yes' || strVal.toLowerCase() === 'available') {
            return (
                <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.25rem', 
                    padding: '0.2rem 0.55rem', 
                    borderRadius: '8px', 
                    background: 'rgba(22, 163, 74, 0.12)', 
                    color: '#16A34A', 
                    fontSize: '0.8rem', 
                    fontWeight: '750'
                }}>
                    <CheckCircle2 size={13} strokeWidth={2.5} />
                    <span>Available</span>
                </span>
            );
        }

        // Values with check mark
        if (strVal.includes('✅')) {
            const cleanText = strVal.replace(/✅/g, '').trim();
            return (
                <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.25rem', 
                    padding: '0.2rem 0.55rem', 
                    borderRadius: '8px', 
                    background: 'rgba(22, 163, 74, 0.12)', 
                    color: '#16A34A', 
                    fontSize: '0.8rem', 
                    fontWeight: '700'
                }}>
                    <CheckCircle2 size={13} strokeWidth={2.5} />
                    <span>{cleanText}</span>
                </span>
            );
        }

        // Standard numerical or descriptive quota limit
        return (
            <span className="cmp-cell-val" style={{ 
                fontWeight: '650', 
                fontSize: '0.84rem',
                display: 'inline-block',
                padding: '0.15rem 0.45rem',
                borderRadius: '6px',
                background: 'rgba(0, 0, 0, 0.03)'
            }}>
                {strVal}
            </span>
        );
    };

    return (
        <div className="subscription-page-root" style={{ padding: '1.25rem 2.5rem', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            <style>{`
                .subscription-page-root {
                    background-color: #F0F9F4;
                    color: #1E293B;
                }
                .subscription-title {
                    color: #064E3B;
                }
                .subscription-subtitle {
                    color: #475569;
                }
                .sub-billing-cycle-badge {
                    background: #DCF2E4;
                }
                .sub-billing-cycle-label {
                    color: #064E3B;
                }
                .sub-tabs-pill-container {
                    background: rgba(220, 242, 228, 0.7);
                    backdrop-filter: blur(8px);
                    border: 1px solid rgba(27, 107, 58, 0.15);
                    box-shadow: 0 8px 32px 0 rgba(27, 107, 58, 0.04);
                }
                .sub-tab-btn {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .sub-tab-btn:not(.active) {
                    color: #475569;
                }
                .sub-tab-btn.active {
                    color: #ffffff;
                }
                .sub-tab-btn:hover {
                    transform: translateY(-1px) scale(1.03);
                    opacity: 0.95;
                }
                .sub-beta-card {
                    background: #ffffff;
                    color: #1E293B;
                    border: 1px solid #E2E8F0;
                }
                .sub-section-title {
                    color: #064E3B;
                }
                .plan-card {
                    background: #ffffff;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .plan-card:hover {
                    transform: translateY(-8px) !important;
                    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.08) !important;
                }
                .plan-title {
                    color: #1E293B;
                }
                .plan-desc {
                    color: #64748B;
                }
                .plan-orig-price {
                    color: #94A3B8;
                }
                .plan-save-badge {
                    color: #1B6B3A;
                    background: #DCF2E4;
                }
                .plan-price {
                    color: #1E293B;
                }
                .plan-period,
                .plan-equiv {
                    color: #64748B;
                }
                .firm-stepper-box {
                    background: #F8FAFC;
                    border: 1px solid #E2E8F0;
                }
                .firm-stepper-box span {
                    color: #475569;
                }
                .firm-stepper-box button {
                    background: white;
                    border: 1px solid #CBD5E1;
                    color: #1E293B;
                }
                .plan-card .upgrade-btn {
                    background: white;
                }
                .upgrade-btn {
                    transition: all 0.2s ease-in-out;
                }
                .upgrade-btn:hover {
                    opacity: 0.95;
                    transform: scale(1.02);
                }
                .plan-divider {
                    border-color: #F1F5F9;
                }
                .plan-included-header {
                    color: #1E293B;
                }
                .plan-feature-item {
                    color: #475569;
                }
                .cmp-table-container {
                    background: white;
                    border: 1px solid #E2E8F0;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.04);
                }
                .cmp-header-icon-wrap {
                    background: #DCF2E4;
                    color: #1B6B3A;
                }
                .cmp-title {
                    color: #064E3B;
                }
                .cmp-desc {
                    color: #64748B;
                }
                .cmp-table-inner-wrap {
                    border: 1px solid #E2E8F0;
                }
                .cmp-th-feature {
                    color: #0F172A;
                    background: #F8FAFC;
                    border-bottom: 2px solid #E2E8F0;
                }
                .cmp-row {
                    border-bottom: 1px solid #E2E8F0;
                }
                .cmp-row-even {
                    background: #ffffff;
                }
                .cmp-row-odd {
                    background: #FAFAFA;
                }
                .cmp-table tr:hover td {
                    background-color: #F8FAFC !important;
                }
                .cmp-feature-name {
                    color: #334155;
                }
                .cmp-cell-val {
                    color: #1E293B;
                }
                .cmp-cell-val.unlimited {
                    color: #16A34A;
                }
                .cmp-cat-header {
                    background: #F1F5F9;
                    color: #0F172A;
                    border-top: 1px solid #E2E8F0;
                    border-bottom: 1px solid #E2E8F0;
                }
                .cmp-cat-header:hover {
                    background: #E2E8F0;
                }
                .cmp-search-box {
                    background: #FFFFFF;
                    border: 1px solid #CBD5E1;
                    color: #0F172A;
                }
                .cmp-filter-chip {
                    background: #F1F5F9;
                    color: #475569;
                    border: 1px solid #E2E8F0;
                }
                .cmp-filter-chip:hover {
                    background: #E2E8F0;
                }
                .cmp-filter-chip.active {
                    background: #1B6B3A !important;
                    color: #FFFFFF !important;
                    border-color: #1B6B3A !important;
                }
                .invoices-history-card {
                    background: white;
                    border: 1px solid #E2E8F0;
                }
                .invoices-title {
                    color: #064E3B;
                }
                .invoices-table-inner-wrap {
                    border: 1px solid #E2E8F0;
                }
                .invoices-thead {
                    background: #F8FAFC;
                }
                .invoices-thead th {
                    color: #94A3B8;
                }
                .invoice-row {
                    border-bottom: 1px solid #F1F5F9;
                }
                .invoice-row.inv-row-even {
                    background: #ffffff;
                }
                .invoice-row.inv-row-odd {
                    background: #FAFAFA;
                }
                .invoice-id {
                    color: #064E3B;
                }
                .invoice-date {
                    color: #64748B;
                }
                .invoice-tier {
                    color: #1E293B;
                }
                .invoice-method-pill {
                    background: #F1F5F9;
                    color: #475569;
                }
                .invoice-status-pill {
                    background: #F0FDF4;
                    color: #1B6B3A;
                }
                .invoice-amount {
                    color: #1E293B;
                }
                .icai-modal-card {
                    background: #ffffff;
                    border: 1px solid #E2E8F0;
                    color: #0F172A;
                }
                .icai-modal-card h3 {
                    color: #0F172A;
                }
                .icai-modal-card p {
                    color: #64748B;
                }
                .icai-modal-info {
                    background: #F8FAFC;
                    border-top: 1px solid #F1F5F9;
                    border-bottom: 1px solid #F1F5F9;
                    color: #475569;
                }
                .icai-modal-cancel-btn {
                    background: #F1F5F9;
                    color: #475569;
                    border: 1px solid #CBD5E1;
                }

                /* Dark Mode Overrides for Subscription Page */
                [data-theme='dark'] .subscription-page-root,
                .dark-theme .subscription-page-root,
                .dark .subscription-page-root {
                    background-color: #0B0F19 !important;
                    background: #0B0F19 !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .subscription-title,
                .dark-theme .subscription-title,
                .dark .subscription-title,
                [data-theme='dark'] .sub-section-title,
                .dark-theme .sub-section-title,
                .dark .sub-section-title,
                [data-theme='dark'] .cmp-title,
                .dark-theme .cmp-title,
                .dark .cmp-title,
                [data-theme='dark'] .invoices-title,
                .dark-theme .invoices-title,
                .dark .invoices-title {
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .subscription-subtitle,
                .dark-theme .subscription-subtitle,
                .dark .subscription-subtitle,
                [data-theme='dark'] .cmp-desc,
                .dark-theme .cmp-desc,
                .dark .cmp-desc {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .sub-billing-cycle-badge,
                .dark-theme .sub-billing-cycle-badge,
                .dark .sub-billing-cycle-badge {
                    background: rgba(16, 185, 129, 0.15) !important;
                    border: 1px solid rgba(16, 185, 129, 0.3) !important;
                }
                [data-theme='dark'] .sub-billing-cycle-label,
                .dark-theme .sub-billing-cycle-label,
                .dark .sub-billing-cycle-label {
                    color: #34D399 !important;
                }
                [data-theme='dark'] .sub-tabs-pill-container,
                .dark-theme .sub-tabs-pill-container,
                .dark .sub-tabs-pill-container {
                    background: #141E33 !important;
                    border: 1px solid #1E293B !important;
                    box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.4) !important;
                }
                [data-theme='dark'] .sub-tab-btn:not(.active),
                .dark-theme .sub-tab-btn:not(.active),
                .dark .sub-tab-btn:not(.active) {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .sub-beta-card,
                .dark-theme .sub-beta-card,
                .dark .sub-beta-card {
                    background: #141E33 !important;
                    border: 1px solid #1E293B !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .plan-card,
                .dark-theme .plan-card,
                .dark .plan-card {
                    background: #141E33 !important;
                    border-color: #1E293B !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .plan-card.is-active,
                .dark-theme .plan-card.is-active,
                .dark .plan-card.is-active {
                    border-color: #0f766e !important;
                    box-shadow: 0 20px 25px -5px rgba(15, 118, 110, 0.35) !important;
                }
                [data-theme='dark'] .plan-title,
                .dark-theme .plan-title,
                .dark .plan-title,
                [data-theme='dark'] .plan-price,
                .dark-theme .plan-price,
                .dark .plan-price {
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .plan-desc,
                .dark-theme .plan-desc,
                .dark .plan-desc,
                [data-theme='dark'] .plan-period,
                .dark-theme .plan-period,
                .dark .plan-period,
                [data-theme='dark'] .plan-equiv,
                .dark-theme .plan-equiv,
                .dark .plan-equiv {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .plan-orig-price,
                .dark-theme .plan-orig-price,
                .dark .plan-orig-price {
                    color: #64748B !important;
                }
                [data-theme='dark'] .plan-save-badge,
                .dark-theme .plan-save-badge,
                .dark .plan-save-badge {
                    background: rgba(16, 185, 129, 0.2) !important;
                    color: #6EE7B7 !important;
                }
                [data-theme='dark'] .firm-stepper-box,
                .dark-theme .firm-stepper-box,
                .dark .firm-stepper-box {
                    background: #0F172A !important;
                    border-color: #1E293B !important;
                }
                [data-theme='dark'] .firm-stepper-box span,
                .dark-theme .firm-stepper-box span,
                .dark .firm-stepper-box span {
                    color: #E2E8F0 !important;
                }
                [data-theme='dark'] .firm-stepper-box button,
                .dark-theme .firm-stepper-box button,
                .dark .firm-stepper-box button {
                    background: #1E293B !important;
                    border-color: #334155 !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .plan-card .upgrade-btn,
                .dark-theme .plan-card .upgrade-btn,
                .dark .plan-card .upgrade-btn {
                    background: #141E33 !important;
                }
                [data-theme='dark'] .plan-card .upgrade-btn:hover,
                .dark-theme .plan-card .upgrade-btn:hover,
                .dark .plan-card .upgrade-btn:hover {
                    background: #1E293B !important;
                }
                [data-theme='dark'] .plan-divider,
                .dark-theme .plan-divider,
                .dark .plan-divider {
                    border-color: #1E293B !important;
                }
                [data-theme='dark'] .plan-included-header,
                .dark-theme .plan-included-header,
                .dark .plan-included-header {
                    color: #E2E8F0 !important;
                }
                [data-theme='dark'] .plan-feature-item,
                .dark-theme .plan-feature-item,
                .dark .plan-feature-item {
                    color: #CBD5E1 !important;
                }
                [data-theme='dark'] .cmp-table-container,
                .dark-theme .cmp-table-container,
                .dark .cmp-table-container,
                [data-theme='dark'] .invoices-history-card,
                .dark-theme .invoices-history-card,
                .dark .invoices-history-card {
                    background: #141E33 !important;
                    border-color: #1E293B !important;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4) !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .cmp-header-icon-wrap,
                .dark-theme .cmp-header-icon-wrap,
                .dark .cmp-header-icon-wrap {
                    background: rgba(16, 185, 129, 0.15) !important;
                    color: #34D399 !important;
                }
                [data-theme='dark'] .cmp-table-inner-wrap,
                .dark-theme .cmp-table-inner-wrap,
                .dark .cmp-table-inner-wrap,
                [data-theme='dark'] .invoices-table-inner-wrap,
                .dark-theme .invoices-table-inner-wrap,
                .dark .invoices-table-inner-wrap {
                    border-color: #1E293B !important;
                }
                [data-theme='dark'] .cmp-table,
                .dark-theme .cmp-table,
                .dark .cmp-table {
                    background: #141E33 !important;
                }
                [data-theme='dark'] .cmp-th-feature,
                .dark-theme .cmp-th-feature,
                .dark .cmp-th-feature {
                    background: #0F172A !important;
                    color: #F8FAFC !important;
                    border-bottom: 2px solid #1E293B !important;
                }
                [data-theme='dark'] .cmp-table th,
                .dark-theme .cmp-table th,
                .dark .cmp-table th {
                    border-bottom: 2px solid #1E293B !important;
                }
                [data-theme='dark'] .cmp-row,
                .dark-theme .cmp-row,
                .dark .cmp-row {
                    border-bottom: 1px solid #1E293B !important;
                }
                [data-theme='dark'] .cmp-row-even,
                .dark-theme .cmp-row-even,
                .dark .cmp-row-even {
                    background: #141E33 !important;
                }
                [data-theme='dark'] .cmp-row-odd,
                .dark-theme .cmp-row-odd,
                .dark .cmp-row-odd {
                    background: #0F172A !important;
                }
                [data-theme='dark'] .cmp-table tr:hover td,
                .dark-theme .cmp-table tr:hover td,
                .dark .cmp-table tr:hover td {
                    background-color: #1E293B !important;
                }
                [data-theme='dark'] .cmp-feature-name,
                .dark-theme .cmp-feature-name,
                .dark .cmp-feature-name {
                    color: #E2E8F0 !important;
                }
                [data-theme='dark'] .cmp-cell-val,
                .dark-theme .cmp-cell-val,
                .dark .cmp-cell-val {
                    color: #F1F5F9 !important;
                }
                [data-theme='dark'] .cmp-cell-val.unlimited,
                .dark-theme .cmp-cell-val.unlimited,
                .dark .cmp-cell-val.unlimited {
                    color: #34D399 !important;
                }
                [data-theme='dark'] .cmp-cat-header,
                .dark-theme .cmp-cat-header,
                .dark .cmp-cat-header {
                    background: #0B1120 !important;
                    color: #F8FAFC !important;
                    border-color: #1E293B !important;
                }
                [data-theme='dark'] .cmp-cat-header:hover,
                .dark-theme .cmp-cat-header:hover,
                .dark .cmp-cat-header:hover {
                    background: #1E293B !important;
                }
                [data-theme='dark'] .cmp-search-box,
                .dark-theme .cmp-search-box,
                .dark .cmp-search-box {
                    background: #0F172A !important;
                    border-color: #334155 !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .cmp-filter-chip,
                .dark-theme .cmp-filter-chip,
                .dark .cmp-filter-chip {
                    background: #1E293B !important;
                    color: #94A3B8 !important;
                    border-color: #334155 !important;
                }
                [data-theme='dark'] .cmp-filter-chip:hover,
                .dark-theme .cmp-filter-chip:hover,
                .dark .cmp-filter-chip:hover {
                    background: #334155 !important;
                }
                [data-theme='dark'] .cmp-filter-chip.active,
                .dark-theme .cmp-filter-chip.active,
                .dark .cmp-filter-chip.active {
                    background: #059669 !important;
                    color: #FFFFFF !important;
                    border-color: #059669 !important;
                }
                [data-theme='dark'] .invoices-header-icon,
                .dark-theme .invoices-header-icon,
                .dark .invoices-header-icon {
                    color: #34D399 !important;
                }
                [data-theme='dark'] .invoices-thead,
                .dark-theme .invoices-thead,
                .dark .invoices-thead {
                    background: #0F172A !important;
                }
                [data-theme='dark'] .invoices-thead th,
                .dark-theme .invoices-thead th,
                .dark .invoices-thead th {
                    color: #94A3B8 !important;
                    border-bottom: 1px solid #1E293B !important;
                }
                [data-theme='dark'] .invoice-row,
                .dark-theme .invoice-row,
                .dark .invoice-row {
                    border-bottom: 1px solid #1E293B !important;
                }
                [data-theme='dark'] .invoice-row.inv-row-even,
                .dark-theme .invoice-row.inv-row-even,
                .dark .invoice-row.inv-row-even {
                    background: #141E33 !important;
                }
                [data-theme='dark'] .invoice-row.inv-row-odd,
                .dark-theme .invoice-row.inv-row-odd,
                .dark .invoice-row.inv-row-odd {
                    background: #0F172A !important;
                }
                [data-theme='dark'] .invoice-id,
                .dark-theme .invoice-id,
                .dark .invoice-id {
                    color: #34D399 !important;
                }
                [data-theme='dark'] .invoice-date,
                .dark-theme .invoice-date,
                .dark .invoice-date {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .invoice-tier,
                .dark-theme .invoice-tier,
                .dark .invoice-tier,
                [data-theme='dark'] .invoice-amount,
                .dark-theme .invoice-amount,
                .dark .invoice-amount {
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .invoice-method-pill,
                .dark-theme .invoice-method-pill,
                .dark .invoice-method-pill {
                    background: #1E293B !important;
                    color: #CBD5E1 !important;
                }
                [data-theme='dark'] .invoice-status-pill,
                .dark-theme .invoice-status-pill,
                .dark .invoice-status-pill {
                    background: rgba(16, 185, 129, 0.18) !important;
                    color: #34D399 !important;
                }
                [data-theme='dark'] .icai-modal-card,
                .dark-theme .icai-modal-card,
                .dark .icai-modal-card {
                    background: #141E33 !important;
                    border-color: #1E293B !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .icai-modal-card h3,
                .dark-theme .icai-modal-card h3,
                .dark .icai-modal-card h3 {
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .icai-modal-card p,
                .dark-theme .icai-modal-card p,
                .dark .icai-modal-card p {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .icai-modal-info,
                .dark-theme .icai-modal-info,
                .dark .icai-modal-info {
                    background: #0F172A !important;
                    border-color: #1E293B !important;
                    color: #CBD5E1 !important;
                }
                [data-theme='dark'] .icai-modal-cancel-btn,
                .dark-theme .icai-modal-cancel-btn,
                .dark .icai-modal-cancel-btn {
                    background: #1E293B !important;
                    border-color: #334155 !important;
                    color: #CBD5E1 !important;
                }
            `}</style>

            {/* Header */}
            <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                            <CreditCard size={22} />
                        </div>
                        <h1 className="subscription-title" style={{ fontSize: '2rem', fontWeight: '850' }}>Subscription & Billing</h1>
                    </div>
                    <p className="subscription-subtitle" style={{ fontWeight: '500' }}>Manage your active workspace tier, features access, and transaction statements.</p>
                </div>
                
                {/* Billing Badge */}
                <div className="sub-billing-cycle-badge" style={{ display: 'flex', padding: '0.6rem 1.25rem', borderRadius: '14px', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="sub-billing-cycle-label" style={{ fontWeight: '800', fontSize: '0.85rem' }}>Annual Billing Cycle</span>
                    <span style={{ background: '#1B6B3A', color: 'white', fontSize: '0.65rem', padding: '0.15rem 0.4rem', borderRadius: '6px', fontWeight: '800' }}>ACTIVE</span>
                </div>
            </div>

            {/* Scrollable Main Content Wrapper */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '2rem' }}>

            {/* Current Tier Widget */}
            <div style={{ 
                background: renewal.gradient, 
                borderRadius: '24px', 
                padding: '1.25rem 2rem', 
                color: 'white', 
                marginBottom: '2rem', 
                position: 'relative', 
                overflow: 'hidden', 
                boxShadow: `0 12px 20px -8px ${renewal.color}30`, 
                transition: 'all 0.5s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1.5rem'
            }}>
                <div style={{ position: 'absolute', right: '-50px', top: '-50px', width: '200px', height: '200px', background: 'rgba(255,255,255,0.03)', borderRadius: '50%', pointerEvents: 'none' }} />
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
                    <div style={{ background: 'rgba(255,255,255,0.15)', width: '48px', height: '48px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Sparkles size={20} />
                    </div>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.9 }}>Active Plan:</span>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: '900', margin: 0, lineHeight: 1.2 }}>{selectedTier}</h2>
                        </div>
                        <p style={{ color: '#DCF2E4', fontWeight: '500', fontSize: '0.85rem', margin: 0, opacity: 0.95 }}>{renewal.desc}</p>
                    </div>
                </div>

                <div style={{ 
                    background: 'rgba(255, 255, 255, 0.1)', 
                    padding: '0.75rem 1.5rem', 
                    borderRadius: '16px', 
                    border: '1px solid rgba(255,255,255,0.12)', 
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1.5rem',
                    flexWrap: 'wrap'
                }}>
                    <div style={{ textAlign: 'left' }}>
                        <p style={{ fontSize: '0.65rem', fontWeight: '800', color: '#DCF2E4', textTransform: 'uppercase', margin: 0, letterSpacing: '0.05em' }}>
                            {selectedTier === 'Trial Plan' ? 'Trial Period Remaining' : 'Next Renewal'}
                        </p>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: '900', margin: 0 }}>
                            {selectedTier === 'Free Plan' ? '-' : selectedTier === 'Trial Plan' ? `${planDaysRemaining || 0} Trial Days (${(() => {
                                const d = new Date();
                                d.setDate(d.getDate() + (planDaysRemaining || 0));
                                return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                            })()})` : (() => {
                                const d = new Date();
                                d.setDate(d.getDate() + (planDaysRemaining || 0));
                                return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                            })()}
                        </h3>
                    </div>
                    <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.2)' }} />
                    <div style={{ textAlign: 'left' }}>
                        <p style={{ fontSize: '0.65rem', fontWeight: '800', color: '#DCF2E4', textTransform: 'uppercase', margin: 0, letterSpacing: '0.05em' }}>
                            {selectedTier === 'Trial Plan' ? 'After Trial Ends' : 'Renewal Amount'}
                        </p>
                        <p style={{ fontSize: '1.1rem', fontWeight: '900', margin: 0 }}>
                            {selectedTier === 'Trial Plan' ? (
                                <>Free Plan <span style={{ fontSize: '0.75rem', fontWeight: '600', opacity: 0.85 }}>(Auto Switch)</span></>
                            ) : selectedTier === 'Free Plan' ? (
                                <>{formatCurrency(0)} <span style={{ fontSize: '0.75rem', fontWeight: '500', opacity: 0.8 }}>Free Tier</span></>
                            ) : (
                                <>{formatCurrency(renewal.price)} <span style={{ fontSize: '0.75rem', fontWeight: '500', opacity: 0.8 }}>+ GST</span></>
                            )}
                        </p>
                    </div>
                </div>
            </div>

            {/* Custom Modern Tabs */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '2rem' }}>
                <div className="sub-tabs-pill-container" style={{ 
                    display: 'flex', 
                    padding: '0.4rem', 
                    borderRadius: '24px', 
                    gap: '0.25rem',
                    flexWrap: 'wrap',
                    justifyContent: 'center'
                }}>
                    {[
                        { id: 'business', label: 'Business', icon: ShieldCheck, color: '#1B6B3A' },
                        { id: 'ca', label: 'FIN-PRO', icon: Award, color: '#1E3A8A' },
                        { id: 'betaclub', label: 'PARTNER LAUNCH DESK', icon: Crown, color: '#7C3AED' }
                    ].map((tab) => {
                        const isTabActive = activeCategory === tab.id;
                        return (
                            <button
                                key={tab.id}
                                className={`sub-tab-btn ${isTabActive ? 'active' : ''}`}
                                onClick={() => setActiveCategory(tab.id)}
                                style={{
                                    padding: '0.75rem 2rem',
                                    borderRadius: '20px',
                                    border: 'none',
                                    background: isTabActive 
                                        ? `linear-gradient(135deg, ${tab.color} 0%, #0c0f1d 160%)` 
                                        : 'transparent',
                                    fontSize: '0.9rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    transform: isTabActive ? 'scale(1.04)' : 'scale(1)',
                                    boxShadow: isTabActive ? `0 10px 15px -3px ${tab.color}40` : 'none'
                                }}
                            >
                                <tab.icon size={16} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Nested Sub-selector when Beta Club is active */}
            {activeCategory === 'betaclub' && (
                <div style={{ 
                    display: 'flex', 
                    justifyContent: 'center', 
                    gap: '2rem', 
                    marginBottom: '3rem', 
                    flexWrap: 'wrap' 
                }}>
                    <div 
                        onClick={() => setBetaSubCategory('investor')}
                        className={`sub-beta-card ${betaSubCategory === 'investor' ? 'active' : ''}`}
                        style={{
                            background: betaSubCategory === 'investor' ? 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' : undefined,
                            padding: '1.25rem 2rem',
                            borderRadius: '24px',
                            cursor: 'pointer',
                            width: '280px',
                            textAlign: 'center',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            boxShadow: betaSubCategory === 'investor' ? '0 15px 30px rgba(124, 58, 237, 0.25)' : 'none',
                            transform: betaSubCategory === 'investor' ? 'scale(1.05) translateY(-4px)' : 'scale(1)'
                        }}
                    >
                        <h4 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '850', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                            <Crown size={20} /> Investor Club
                        </h4>
                    </div>

                    <div 
                        onClick={() => setBetaSubCategory('product')}
                        className={`sub-beta-card ${betaSubCategory === 'product' ? 'active' : ''}`}
                        style={{
                            background: betaSubCategory === 'product' ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : undefined,
                            padding: '1.25rem 2rem',
                            borderRadius: '24px',
                            cursor: 'pointer',
                            width: '280px',
                            textAlign: 'center',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            boxShadow: betaSubCategory === 'product' ? '0 15px 30px rgba(236, 72, 153, 0.25)' : 'none',
                            transform: betaSubCategory === 'product' ? 'scale(1.05) translateY(-4px)' : 'scale(1)'
                        }}
                    >
                        <h4 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '850', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                            <Zap size={20} /> Products & Ideas
                        </h4>
                    </div>
                </div>
            )}

            {/* Trial Period Option & Status Card (Controlled by Admin Settings) */}
            {activeCategory === 'business' && (() => {
                const isOnTrial = selectedTier === 'Trial Plan';
                const isOnFree = selectedTier === 'Free Plan';
                const canStartTrial = isOnFree && !user?.trial_used && trialConfig.trial_enabled;
                const trialEnded = isOnFree && Boolean(user?.trial_used || user?.trial_expired);

                return (
                    <div
                        style={{
                            borderRadius: '20px',
                            border: isOnTrial ? '2px solid #0F766E' : '1px solid #CBD5E1',
                            background: isOnTrial
                                ? 'linear-gradient(135deg, rgba(15, 118, 110, 0.08) 0%, rgba(16, 185, 129, 0.05) 100%)'
                                : '#F8FAFC',
                            padding: '1.25rem 1.75rem',
                            marginBottom: '2rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '1rem'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 320px' }}>
                            <div style={{
                                width: '46px',
                                height: '46px',
                                borderRadius: '14px',
                                background: isOnTrial ? '#0F766E' : '#E2E8F0',
                                color: isOnTrial ? '#FFFFFF' : '#334155',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}>
                                <Sparkles size={22} />
                            </div>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                    <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>
                                        Trial Period — All Features Unlocked
                                    </h4>
                                    <span style={{
                                        fontSize: '0.72rem',
                                        fontWeight: '800',
                                        padding: '0.2rem 0.65rem',
                                        borderRadius: '9999px',
                                        background: isOnTrial ? '#CCFBF1' : '#E2E8F0',
                                        color: isOnTrial ? '#0F766E' : '#475569',
                                        textTransform: 'uppercase'
                                    }}>
                                        {trialConfig.default_trial_days} Days Duration
                                    </span>
                                </div>
                                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.84rem', color: '#475569', fontWeight: '500' }}>
                                    {isOnTrial
                                        ? `${planDaysRemaining || 0} Trial Period day(s) remaining. Enjoy unlimited access to all Business modules before automatic transition to Free Plan.`
                                        : trialEnded
                                            ? 'Your Trial Period has ended and your account has been switched to the Free Plan. Upgrade to a paid tier below to unlock all features again.'
                                            : trialConfig.trial_enabled
                                                ? `Try every Business module & Elite feature free for ${trialConfig.default_trial_days} days. Automatically switches to Free Plan when ended.`
                                                : 'Trial Period onboarding is currently paused by the platform administrator.'}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            {isOnTrial ? (
                                <span style={{
                                    padding: '0.6rem 1.25rem',
                                    borderRadius: '12px',
                                    background: '#0F766E',
                                    color: '#FFFFFF',
                                    fontWeight: '800',
                                    fontSize: '0.82rem'
                                }}>
                                    Active Trial ({planDaysRemaining || 0} Days Left)
                                </span>
                            ) : canStartTrial ? (
                                <button
                                    type="button"
                                    onClick={handleStartTrial}
                                    disabled={trialStarting}
                                    style={{
                                        padding: '0.7rem 1.4rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #0F766E 0%, #059669 100%)',
                                        color: '#FFFFFF',
                                        fontWeight: '800',
                                        fontSize: '0.85rem',
                                        cursor: trialStarting ? 'wait' : 'pointer',
                                        boxShadow: '0 6px 14px rgba(15, 118, 110, 0.25)'
                                    }}
                                >
                                    {trialStarting ? 'Activating Trial...' : `Activate ${trialConfig.default_trial_days}-Day Trial Period`}
                                </button>
                            ) : trialEnded ? (
                                <span style={{
                                    padding: '0.6rem 1.1rem',
                                    borderRadius: '12px',
                                    background: '#E2E8F0',
                                    color: '#334155',
                                    fontWeight: '800',
                                    fontSize: '0.8rem'
                                }}>
                                    Free Plan Active (Trial Ended)
                                </span>
                            ) : !trialConfig.trial_enabled && isOnFree ? (
                                <span style={{
                                    padding: '0.6rem 1.1rem',
                                    borderRadius: '12px',
                                    background: '#FEF3C7',
                                    color: '#92400E',
                                    fontWeight: '800',
                                    fontSize: '0.8rem'
                                }}>
                                    Disabled by Admin
                                </span>
                            ) : (
                                <span style={{
                                    padding: '0.6rem 1.1rem',
                                    borderRadius: '12px',
                                    background: '#ECFDF5',
                                    color: '#065F46',
                                    fontWeight: '800',
                                    fontSize: '0.8rem'
                                }}>
                                    {selectedTier} Active
                                </span>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Pricing Tiers Selection Grid */}
            <h3 className="sub-section-title" style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', marginBottom: '1.25rem' }}>Upgrade Workspace Tier</h3>
            <div style={{
                overflowX: 'auto',
                paddingTop: '6px',
                paddingBottom: '1rem',
                marginBottom: '2.5rem'
            }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: activeCategory === 'business'
                        ? 'repeat(5, minmax(268px, 1fr))'
                        : `repeat(${allTiers[activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory].length}, minmax(268px, 1fr))`,
                    gap: '1.15rem',
                    maxWidth: allTiers[activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory].length < 3 ? '800px' : 'none',
                    margin: allTiers[activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? '0 auto' : '0 auto') : activeCategory].length < 3 ? '0 auto' : '0'
                }}>
                    {allTiers[activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory].map((tier, idx) => {
                        const isFirmPlan = tier.name === 'Fin-Pro Firm';
                        const isAnnual = !tier.period || tier.period === 'year';
                        const price = isFirmPlan ? (1499 + Math.max(0, firmMembersCount - 3) * 299) : (tier.priceAnnually || tier.price);
                        const originalPrice = isFirmPlan ? (2499 + Math.max(0, firmMembersCount - 3) * 499) : tier.originalPrice;
                        const monthlyEquiv = isAnnual ? Math.round(price / 12) : price;
                        const savings = originalPrice ? Math.max(0, originalPrice - price) : 0;

                        const currentCategoryKey = activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory;
                        const activeModulePlan =
                            currentCategoryKey === 'business' ? (user?.active_subscriptions?.business?.plan || user?.tier || 'Free Plan') :
                            currentCategoryKey === 'ca' ? (user?.active_subscriptions?.fin_pro?.plan || user?.finpro_plan || null) :
                            currentCategoryKey === 'betaclub_investor' ? (user?.active_subscriptions?.investor?.plan || user?.investor_plan || (localStorage.getItem('cliks_investor_active') === 'true' ? 'Basic Investor' : null)) :
                            currentCategoryKey === 'betaclub_product' ? (user?.active_subscriptions?.poster?.plan || user?.poster_plan || (localStorage.getItem('cliks_poster_active') === 'true' ? 'Monthly Innovator' : null)) : null;

                        const isActive = tier.name === activeModulePlan || (tier.name === selectedTier && currentCategoryKey === 'business');
                        const TierIcon = tier.icon;

                        const tierThemes = {
                            'Micro Plan': {
                                border: '#166534',
                                iconColor: '#15803D',
                                iconBg: '#F0FDF4',
                                iconBorder: '#BBF7D0',
                                topPill: 'MICRO TIER',
                                topPillBg: '#DCFCE7',
                                topPillText: '#15803D',
                                buttonBg: '#15803D',
                                offerBg: 'linear-gradient(90deg, #DCFCE7 0%, #A7F3D0 100%)',
                                offerBorder: '#86EFAC',
                                offerText: '#166534',
                                checkBg: '#DCFCE7',
                                checkColor: '#16A34A',
                                saveColor: '#15803D'
                            },
                            'Starter Plan': {
                                border: '#E2E8F0',
                                iconColor: '#16A34A',
                                iconBg: '#F0FDF4',
                                iconBorder: '#BBF7D0',
                                topPill: 'GROWING SMB',
                                topPillBg: '#DCFCE7',
                                topPillText: '#15803D',
                                buttonBg: '#16A34A',
                                offerBg: 'linear-gradient(90deg, #DCFCE7 0%, #A7F3D0 100%)',
                                offerBorder: '#86EFAC',
                                offerText: '#166534',
                                checkBg: '#DCFCE7',
                                checkColor: '#16A34A',
                                saveColor: '#15803D'
                            },
                            'Standard Plan': {
                                border: '#2563EB',
                                iconColor: '#2563EB',
                                iconBg: '#EFF6FF',
                                iconBorder: '#BFDBFE',
                                topPill: 'RECOMMENDED',
                                topPillBg: '#2563EB',
                                topPillText: '#FFFFFF',
                                isRecommended: true,
                                buttonBg: '#2563EB',
                                offerBg: 'linear-gradient(90deg, #DBEAFE 0%, #BFDBFE 100%)',
                                offerBorder: '#93C5FD',
                                offerText: '#1E40AF',
                                checkBg: '#DBEAFE',
                                checkColor: '#2563EB',
                                saveColor: '#1D4ED8'
                            },
                            'Growth Plan': {
                                border: '#E2E8F0',
                                iconColor: '#0284C7',
                                iconBg: '#F0F9FF',
                                iconBorder: '#BAE6FD',
                                topPill: 'SCALING SMB',
                                topPillBg: '#E0F2FE',
                                topPillText: '#0369A1',
                                buttonBg: '#0284C7',
                                offerBg: 'linear-gradient(90deg, #CCFBF1 0%, #A7F3D0 100%)',
                                offerBorder: '#6EE7B7',
                                offerText: '#065F46',
                                checkBg: '#E0F2FE',
                                checkColor: '#0284C7',
                                saveColor: '#0369A1'
                            },
                            'Elite Suite': {
                                border: '#D97706',
                                iconColor: '#B45309',
                                iconBg: '#FFFBEB',
                                iconBorder: '#FDE68A',
                                topPill: 'ENTERPRISE',
                                topPillBg: '#D97706',
                                topPillText: '#FFFFFF',
                                isElite: true,
                                buttonBg: '#B45309',
                                offerBg: 'linear-gradient(90deg, #FEF3C7 0%, #FDE68A 100%)',
                                offerBorder: '#FCD34D',
                                offerText: '#92400E',
                                checkBg: '#FEF3C7',
                                checkColor: '#D97706',
                                saveColor: '#B45309'
                            }
                        };

                        const theme = tierThemes[tier.name] || {
                            border: isActive ? '#166534' : '#E2E8F0',
                            iconColor: tier.color || '#0F766E',
                            iconBg: `${tier.color || '#0F766E'}15`,
                            iconBorder: `${tier.color || '#0F766E'}30`,
                            topPill: tier.badge || 'PLAN',
                            topPillBg: `${tier.color || '#0F766E'}18`,
                            topPillText: tier.color || '#0F766E',
                            buttonBg: tier.color || '#0F766E',
                            offerBg: 'linear-gradient(90deg, #DCFCE7 0%, #BBF7D0 100%)',
                            offerBorder: '#86EFAC',
                            offerText: '#166534',
                            checkBg: `${tier.color || '#0F766E'}18`,
                            checkColor: tier.color || '#0F766E',
                            saveColor: tier.color || '#15803D'
                        };

                        const cardBorder = isActive
                            ? '1.5px solid #166534'
                            : (theme.isRecommended || theme.isElite)
                                ? `1.5px solid ${theme.border}`
                                : `1px solid ${theme.border}`;

                        return (
                            <div
                                key={idx}
                                className={`plan-card ${isActive ? 'is-active' : ''}`}
                                onClick={() => {
                                    if (currentCategoryKey !== 'ca') setSelectedTier(tier.name);
                                }}
                                style={{
                                    background: '#FFFFFF',
                                    borderRadius: '18px',
                                    border: cardBorder,
                                    padding: '1.25rem 1.25rem 1.5rem',
                                    position: 'relative',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    boxShadow: isActive
                                        ? '0 10px 24px -6px rgba(22, 101, 52, 0.14)'
                                        : theme.isRecommended
                                            ? '0 10px 24px -6px rgba(37, 99, 235, 0.12)'
                                            : '0 2px 8px rgba(15, 23, 42, 0.04)'
                                }}
                            >
                                {/* Row 1: Top Pill */}
                                <div style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center' }}>
                                    {isActive ? (
                                        <span style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            background: '#14532D',
                                            color: '#FFFFFF',
                                            fontSize: '0.66rem',
                                            fontWeight: '800',
                                            padding: '0.32rem 0.72rem',
                                            borderRadius: '999px',
                                            letterSpacing: '0.03em',
                                            textTransform: 'uppercase'
                                        }}>
                                            <Check size={11} strokeWidth={3} />
                                            CURRENTLY ACTIVE PLAN
                                        </span>
                                    ) : (
                                        <span style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            background: theme.topPillBg,
                                            color: theme.topPillText,
                                            fontSize: '0.66rem',
                                            fontWeight: '800',
                                            padding: '0.32rem 0.72rem',
                                            borderRadius: '999px',
                                            letterSpacing: '0.03em',
                                            textTransform: 'uppercase'
                                        }}>
                                            {theme.isRecommended && <Sparkles size={11} />}
                                            {theme.isElite && <Crown size={11} />}
                                            {theme.topPill}
                                        </span>
                                    )}
                                </div>

                                {/* Row 2: Icon & Save Badge */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
                                    <div style={{
                                        width: '40px',
                                        height: '40px',
                                        borderRadius: '11px',
                                        background: theme.iconBg,
                                        border: `1px solid ${theme.iconBorder}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: theme.iconColor
                                    }}>
                                        <TierIcon size={19} />
                                    </div>
                                    {savings > 0 && (
                                        <span style={{
                                            fontSize: '0.74rem',
                                            fontWeight: '750',
                                            color: theme.saveColor,
                                            background: '#FFFFFF',
                                            border: '1px solid #CBD5E1',
                                            padding: '0.25rem 0.65rem',
                                            borderRadius: '8px'
                                        }}>
                                            Save {formatCurrency(savings)}
                                        </span>
                                    )}
                                </div>

                                {/* Row 3: Title & Description */}
                                <h4 className="plan-title" style={{ fontSize: '1.15rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.35rem 0' }}>
                                    {tier.name}
                                </h4>
                                <p className="plan-desc" style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '500', lineHeight: 1.45, margin: '0 0 0.9rem 0', minHeight: '36px' }}>
                                    {tier.desc}
                                </p>

                                {/* Row 4: Offer Pill */}
                                <div style={{ marginBottom: '0.9rem' }}>
                                    <span style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '0.32rem 0.75rem',
                                        borderRadius: '999px',
                                        background: theme.offerBg,
                                        border: `1px solid ${theme.offerBorder}`,
                                        color: theme.offerText,
                                        fontSize: '0.74rem',
                                        fontWeight: '750'
                                    }}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#EF4444', flexShrink: 0 }} />
                                        Offer • 89d left
                                        <Sparkles size={12} />
                                    </span>
                                </div>

                                {/* Row 5: Price Box */}
                                <div style={{
                                    background: '#F8FAFC',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '14px',
                                    padding: '0.9rem 1rem',
                                    marginBottom: '0.95rem'
                                }}>
                                    {originalPrice != null && (
                                        <div style={{ fontSize: '0.82rem', fontWeight: '600', color: '#94A3B8', textDecoration: 'line-through', marginBottom: '0.2rem' }}>
                                            {formatCurrency(originalPrice)}/mo
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                                        <span className="plan-price" style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0F172A', lineHeight: 1.1 }}>
                                            {formatCurrency(monthlyEquiv)}
                                        </span>
                                        <span className="plan-period" style={{ fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                                            / mo
                                        </span>
                                    </div>
                                    {isAnnual ? (
                                        <>
                                            <div style={{ fontSize: '0.77rem', fontWeight: '600', color: '#475569', marginTop: '0.35rem' }}>
                                                Billed annually at {formatCurrency(price)} / yr
                                            </div>
                                            <div style={{ fontSize: '0.71rem', fontWeight: '500', color: '#94A3B8', marginTop: '0.15rem' }}>
                                                (Equivalent to {formatCurrency(monthlyEquiv)} per month)
                                            </div>
                                        </>
                                    ) : (
                                        <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748B', marginTop: '0.35rem' }}>
                                            (Billed every month)
                                        </div>
                                    )}
                                </div>

                                {isFirmPlan && (
                                    <div className="firm-stepper-box" style={{
                                        margin: '0 0 0.95rem 0',
                                        padding: '0.75rem 1rem',
                                        borderRadius: '14px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.35rem'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.8rem', fontWeight: '700' }}>Total Team Members:</span>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setFirmMembersCount(prev => Math.max(1, prev - 1));
                                                    }}
                                                    style={{
                                                        width: '24px',
                                                        height: '24px',
                                                        borderRadius: '50%',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '0.85rem'
                                                    }}
                                                >-</button>
                                                <span style={{ fontSize: '0.9rem', fontWeight: '800', minWidth: '16px', textAlign: 'center' }}>{firmMembersCount}</span>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setFirmMembersCount(prev => prev + 1);
                                                    }}
                                                    style={{
                                                        width: '24px',
                                                        height: '24px',
                                                        borderRadius: '50%',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '0.85rem'
                                                    }}
                                                >+</button>
                                            </div>
                                        </div>
                                        {firmMembersCount > 3 && (
                                            <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#2563EB', textAlign: 'right' }}>
                                                +{firmMembersCount - 3} extra members (₹299/mo each)
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Row 6: Action Button */}
                                {isActive ? (
                                    <button
                                        disabled
                                        style={{
                                            width: '100%',
                                            padding: '0.72rem 1rem',
                                            borderRadius: '10px',
                                            border: '1px solid #A7F3D0',
                                            background: '#ECFDF5',
                                            color: '#065F46',
                                            fontWeight: '750',
                                            fontSize: '0.84rem',
                                            cursor: 'default',
                                            marginBottom: '1.25rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <CheckCheck size={15} />
                                        Currently Active Plan
                                    </button>
                                ) : activeCategory === 'betaclub' ? (
                                    <button
                                        type="button"
                                        disabled
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                        }}
                                        style={{
                                            width: '100%',
                                            padding: '0.72rem 1rem',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: theme.buttonBg,
                                            color: '#FFFFFF',
                                            fontWeight: '750',
                                            fontSize: '0.84rem',
                                            cursor: 'default',
                                            pointerEvents: 'none',
                                            userSelect: 'none',
                                            marginBottom: '1.25rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            opacity: 0.85
                                        }}
                                    >
                                        Upgrade Plan
                                        <ArrowRight size={15} />
                                    </button>
                                ) : (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleUpgrade(tier);
                                        }}
                                        disabled={isProcessing}
                                        style={{
                                            width: '100%',
                                            padding: '0.72rem 1rem',
                                            borderRadius: '10px',
                                            border: 'none',
                                            background: theme.buttonBg,
                                            color: '#FFFFFF',
                                            fontWeight: '750',
                                            fontSize: '0.84rem',
                                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                                            marginBottom: '1.25rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px',
                                            transition: 'opacity 0.15s ease'
                                        }}
                                    >
                                        {isProcessing ? 'Connecting...' : 'Upgrade Plan'}
                                        {!isProcessing && <ArrowRight size={15} />}
                                    </button>
                                )}

                                {/* Row 7: What's Included */}
                                <div className="plan-divider" style={{ borderTop: '1px solid #F1F5F9', paddingTop: '1rem', flex: 1 }}>
                                    <p className="plan-included-header" style={{ fontSize: '0.72rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase', marginBottom: '0.75rem', letterSpacing: '0.05em' }}>
                                        WHAT'S INCLUDED
                                    </p>
                                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.68rem' }}>
                                        {tier.features.map((feature, i) => (
                                            <li key={i} className="plan-feature-item" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', fontWeight: '500', color: '#334155', lineHeight: 1.4 }}>
                                                <span style={{
                                                    width: '16px',
                                                    height: '16px',
                                                    borderRadius: '50%',
                                                    background: theme.checkBg,
                                                    color: theme.checkColor,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                    marginTop: '1px'
                                                }}>
                                                    <Check size={10} strokeWidth={3} />
                                                </span>
                                                <span>{feature}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Plan Comparison Table Section (Business Category) — Zoho Books Inspired Comprehensive Matrix */}
            {activeCategory === 'business' && (
                <div className="cmp-table-container" style={{ borderRadius: '32px', padding: '2.25rem 2.5rem', marginBottom: '3rem' }}>
                    {/* Header & Controls */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.5rem', marginBottom: '1.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                            <div className="cmp-header-icon-wrap" style={{ width: '42px', height: '42px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <ShieldCheck size={24} />
                            </div>
                            <div>
                                <h3 className="cmp-title" style={{ fontSize: '1.45rem', fontWeight: '900', margin: 0, letterSpacing: '-0.01em' }}>
                                    Full Subscription Features & Limit Allocation Matrix
                                </h3>
                                <p className="cmp-desc" style={{ fontSize: '0.86rem', margin: '0.2rem 0 0 0', fontWeight: '500' }}>
                                    Comprehensive breakdown across 9 categories (94+ platform features) based on the official Cliks Business Feature Allocation Document.
                                </p>
                            </div>
                        </div>

                        {/* Search & Global Accordion Controls */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                            {/* Live Search Input */}
                            <div style={{ position: 'relative', minWidth: '280px' }}>
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={featureSearch}
                                    onChange={(e) => setFeatureSearch(e.target.value)}
                                    placeholder="Search features (e.g. E-Invoicing, BRS, Godown)..."
                                    className="cmp-search-box"
                                    style={{
                                        width: '100%',
                                        padding: '0.65rem 1rem 0.65rem 2.25rem',
                                        borderRadius: '12px',
                                        fontSize: '0.84rem',
                                        outline: 'none',
                                        boxSizing: 'border-box'
                                    }}
                                />
                                {featureSearch && (
                                    <button
                                        onClick={() => setFeatureSearch('')}
                                        style={{
                                            position: 'absolute',
                                            right: '10px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            color: '#94A3B8',
                                            fontSize: '0.85rem',
                                            fontWeight: '700'
                                        }}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Expand / Collapse All */}
                            <button
                                onClick={expandAllCategories}
                                className="cmp-filter-chip"
                                style={{
                                    padding: '0.6rem 1rem',
                                    borderRadius: '12px',
                                    fontSize: '0.8rem',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                }}
                            >
                                <ChevronDown size={14} /> Expand All
                            </button>
                            <button
                                onClick={collapseAllCategories}
                                className="cmp-filter-chip"
                                style={{
                                    padding: '0.6rem 1rem',
                                    borderRadius: '12px',
                                    fontSize: '0.8rem',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                }}
                            >
                                <ChevronUp size={14} /> Collapse All
                            </button>
                        </div>
                    </div>

                    {/* Category Filter Pills (Zoho Books Style Sub-Nav) */}
                    <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.75rem', marginBottom: '1.25rem', scrollbarWidth: 'thin' }}>
                        <button
                            onClick={() => setSelectedCategoryFilter('all')}
                            className={`cmp-filter-chip ${selectedCategoryFilter === 'all' ? 'active' : ''}`}
                            style={{
                                padding: '0.5rem 1rem',
                                borderRadius: '20px',
                                fontSize: '0.8rem',
                                fontWeight: '750',
                                whiteSpace: 'nowrap',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            All Categories (94)
                        </button>
                        {FULL_SUBSCRIPTION_MATRIX.map(cat => {
                            const isCatActive = selectedCategoryFilter === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => setSelectedCategoryFilter(cat.id)}
                                    className={`cmp-filter-chip ${isCatActive ? 'active' : ''}`}
                                    style={{
                                        padding: '0.5rem 1rem',
                                        borderRadius: '20px',
                                        fontSize: '0.8rem',
                                        fontWeight: '700',
                                        whiteSpace: 'nowrap',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    {getCategoryIcon(cat.icon)}
                                    <span>{cat.category.replace(/^[0-9]+\.\s*/, '')}</span>
                                    <span style={{ 
                                        fontSize: '0.7rem', 
                                        background: isCatActive ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.06)', 
                                        padding: '0.1rem 0.4rem', 
                                        borderRadius: '10px' 
                                    }}>
                                        {cat.features.length}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Table Container */}
                    <div className="cmp-table-inner-wrap" style={{ borderRadius: '24px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="cmp-table" style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', textAlign: 'center', fontFamily: "'Inter', sans-serif" }}>
                                <thead>
                                    <tr>
                                        {/* Column 1: Feature Header */}
                                        <th className="cmp-th-feature" style={{ width: '28%', padding: '1.5rem 1.5rem', textAlign: 'left', verticalAlign: 'middle', borderBottom: '2px solid #E2E8F0' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#064E3B' }}>Platform Features</div>
                                            <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '500', marginTop: '0.2rem' }}>
                                                {featureSearch ? `Search results for "${featureSearch}"` : 'Compare exact quotas & parameters'}
                                            </div>
                                        </th>

                                        {/* Column 2: Micro Plan */}
                                        <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#059669', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Micro</div>
                                            <div style={{ fontSize: '1rem', fontWeight: '800' }}>₹3,000<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / yr</span></div>
                                            <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹250 / mo</div>
                                            {selectedTier === 'Micro Plan' ? (
                                                <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(allTiers.business?.[0])}
                                                    disabled={isProcessing}
                                                    style={{
                                                        background: 'white',
                                                        color: '#059669',
                                                        border: 'none',
                                                        padding: '0.35rem 0.75rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                    }}
                                                >
                                                    Select Micro
                                                </button>
                                            )}
                                        </th>

                                        {/* Column 3: Starter Plan */}
                                        <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#16A34A', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Starter</div>
                                            <div style={{ fontSize: '1rem', fontWeight: '800' }}>₹6,996<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / yr</span></div>
                                            <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹583 / mo</div>
                                            {selectedTier === 'Starter Plan' ? (
                                                <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(allTiers.business?.[1])}
                                                    disabled={isProcessing}
                                                    style={{
                                                        background: 'white',
                                                        color: '#16A34A',
                                                        border: 'none',
                                                        padding: '0.35rem 0.75rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                    }}
                                                >
                                                    Select Starter
                                                </button>
                                            )}
                                        </th>

                                        {/* Column 4: Standard Plan (Popular) */}
                                        <th style={{ width: '15%', padding: '1.25rem 0.75rem', background: '#2563EB', color: 'white', verticalAlign: 'top', position: 'relative', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                            <div style={{ 
                                                position: 'absolute', 
                                                top: '-1px', 
                                                left: '50%', 
                                                transform: 'translateX(-50%)', 
                                                background: '#F59E0B', 
                                                color: '#1E293B', 
                                                fontSize: '0.62rem', 
                                                fontWeight: '900', 
                                                padding: '0.15rem 0.6rem', 
                                                borderRadius: '0 0 6px 6px',
                                                letterSpacing: '0.04em',
                                                textTransform: 'uppercase'
                                            }}>
                                                RECOMMENDED
                                            </div>
                                            <div style={{ fontSize: '1.2rem', fontWeight: '900', marginBottom: '0.2rem', marginTop: '0.4rem' }}>Standard</div>
                                            <div style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹10,788<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / yr</span></div>
                                            <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹899 / mo</div>
                                            {selectedTier === 'Standard Plan' ? (
                                                <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(allTiers.business?.[2])}
                                                    disabled={isProcessing}
                                                    style={{
                                                        background: 'white',
                                                        color: '#2563EB',
                                                        border: 'none',
                                                        padding: '0.35rem 0.75rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '850',
                                                        cursor: 'pointer',
                                                        width: '100%',
                                                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                                                    }}
                                                >
                                                    Select Standard
                                                </button>
                                            )}
                                        </th>

                                        {/* Column 5: Growth Plan */}
                                        <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#0284C7', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Growth</div>
                                            <div style={{ fontSize: '1rem', fontWeight: '800' }}>₹17,988<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / yr</span></div>
                                            <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹1,499 / mo</div>
                                            {selectedTier === 'Growth Plan' ? (
                                                <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(allTiers.business?.[3])}
                                                    disabled={isProcessing}
                                                    style={{
                                                        background: 'white',
                                                        color: '#0284C7',
                                                        border: 'none',
                                                        padding: '0.35rem 0.75rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                    }}
                                                >
                                                    Select Growth
                                                </button>
                                            )}
                                        </th>

                                        {/* Column 6: Elite Suite */}
                                        <th style={{ width: '15%', padding: '1.25rem 0.75rem', background: '#7C3AED', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Elite</div>
                                            <div style={{ fontSize: '1rem', fontWeight: '800' }}>₹29,988<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / yr</span></div>
                                            <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹2,499 / mo</div>
                                            {selectedTier === 'Elite Suite' ? (
                                                <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(allTiers.business?.[4])}
                                                    disabled={isProcessing}
                                                    style={{
                                                        background: 'white',
                                                        color: '#7C3AED',
                                                        border: 'none',
                                                        padding: '0.35rem 0.75rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                    }}
                                                >
                                                    Select Elite
                                                </button>
                                            )}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {/* 9 Category Accordion Sections */}
                                    {FULL_SUBSCRIPTION_MATRIX.map((cat, catIdx) => {
                                        // Category filter check
                                        if (selectedCategoryFilter !== 'all' && selectedCategoryFilter !== cat.id) {
                                            return null;
                                        }

                                        // Search query filter
                                        const query = featureSearch.toLowerCase().trim();
                                        const visibleFeatures = cat.features.filter(f => {
                                            if (!query) return true;
                                            return (
                                                f.name.toLowerCase().includes(query) ||
                                                String(f.micro).toLowerCase().includes(query) ||
                                                String(f.starter).toLowerCase().includes(query) ||
                                                String(f.standard).toLowerCase().includes(query) ||
                                                String(f.growth).toLowerCase().includes(query) ||
                                                String(f.elite).toLowerCase().includes(query)
                                            );
                                        });

                                        if (visibleFeatures.length === 0) return null;

                                        const isExpanded = expandedCategories[cat.id] ?? true;

                                        return (
                                            <React.Fragment key={cat.id}>
                                                {/* Accordion Category Header Bar */}
                                                <tr
                                                    onClick={() => toggleCategory(cat.id)}
                                                    className="cmp-cat-header"
                                                    style={{
                                                        cursor: 'pointer',
                                                        userSelect: 'none',
                                                        transition: 'background 0.15s ease'
                                                    }}
                                                >
                                                    <td
                                                        colSpan={6}
                                                        style={{
                                                            padding: '0.95rem 1.5rem',
                                                            textAlign: 'left'
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                                <span style={{ 
                                                                    display: 'inline-flex', 
                                                                    alignItems: 'center', 
                                                                    justifyContent: 'center',
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '8px',
                                                                    background: '#1B6B3A',
                                                                    color: 'white'
                                                                }}>
                                                                    {getCategoryIcon(cat.icon)}
                                                                </span>
                                                                <span style={{ fontSize: '0.96rem', fontWeight: '850', letterSpacing: '-0.01em' }}>
                                                                    {cat.category}
                                                                </span>
                                                                <span style={{ 
                                                                    fontSize: '0.74rem', 
                                                                    fontWeight: '700', 
                                                                    background: 'rgba(27, 107, 58, 0.12)', 
                                                                    color: '#1B6B3A', 
                                                                    padding: '0.2rem 0.55rem', 
                                                                    borderRadius: '12px' 
                                                                }}>
                                                                    {visibleFeatures.length} {visibleFeatures.length === 1 ? 'Feature' : 'Features'}
                                                                </span>
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748B', fontSize: '0.8rem', fontWeight: '700' }}>
                                                                <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
                                                                {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {/* Features under this category */}
                                                {isExpanded && visibleFeatures.map((feat, fIdx) => (
                                                    <tr key={fIdx} className={`cmp-row ${fIdx % 2 === 0 ? 'cmp-row-even' : 'cmp-row-odd'}`}>
                                                        {/* Feature Name */}
                                                        <td className="cmp-feature-name" style={{ padding: '0.85rem 1.5rem', textAlign: 'left', fontWeight: '700', fontSize: '0.88rem' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#1B6B3A', opacity: 0.6, flexShrink: 0 }} />
                                                                <span>{feat.name}</span>
                                                            </div>
                                                        </td>

                                                        {/* Micro */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.micro)}
                                                        </td>

                                                        {/* Starter */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.starter)}
                                                        </td>

                                                        {/* Standard */}
                                                        <td style={{ padding: '0.85rem 0.75rem', background: 'rgba(37, 99, 235, 0.03)' }}>
                                                            {renderCellValue(feat.standard)}
                                                        </td>

                                                        {/* Growth */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.growth)}
                                                        </td>

                                                        {/* Elite */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.elite)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Section 2: Cliks Business Optional Add-on Packs */}
                    <div style={{ marginTop: '3.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                            <div className="cmp-header-icon-wrap" style={{ width: '36px', height: '36px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <PlusCircle size={20} />
                            </div>
                            <div>
                                <h4 style={{ fontSize: '1.25rem', fontWeight: '850', margin: 0 }}>
                                    Cliks Business — Optional Capability Add-ons
                                </h4>
                                <p style={{ fontSize: '0.84rem', color: '#64748B', margin: '0.2rem 0 0 0', fontWeight: '500' }}>
                                    Scale seats, locations, or compliance calls on demand without having to force-upgrade your core subscription.
                                </p>
                            </div>
                        </div>

                        <div className="cmp-table-inner-wrap" style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontFamily: "'Inter', sans-serif" }}>
                                    <thead style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0' }}>
                                        <tr>
                                            <th style={{ padding: '1rem 1.5rem', fontSize: '0.84rem', fontWeight: '800', color: '#475569' }}>Add-on Module</th>
                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.84rem', fontWeight: '800', color: '#475569' }}>Monthly Rate</th>
                                            <th style={{ padding: '1rem 1.25rem', fontSize: '0.84rem', fontWeight: '800', color: '#475569' }}>Annual Rate</th>
                                            <th style={{ padding: '1rem 1.5rem', fontSize: '0.84rem', fontWeight: '800', color: '#475569' }}>What it Includes</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {CLIKS_OPTIONAL_ADDONS.map((addon, aIdx) => (
                                            <tr key={aIdx} className={`cmp-row ${aIdx % 2 === 0 ? 'cmp-row-even' : 'cmp-row-odd'}`}>
                                                <td style={{ padding: '0.9rem 1.5rem', fontWeight: '800', fontSize: '0.9rem', color: '#064E3B' }}>
                                                    {addon.name}
                                                </td>
                                                <td style={{ padding: '0.9rem 1.25rem', fontWeight: '750', fontSize: '0.86rem', color: '#1E293B' }}>
                                                    {addon.pricingMonth}
                                                </td>
                                                <td style={{ padding: '0.9rem 1.25rem', fontWeight: '750', fontSize: '0.86rem', color: '#2563EB' }}>
                                                    {addon.pricingYear}
                                                </td>
                                                <td style={{ padding: '0.9rem 1.5rem', fontSize: '0.84rem', color: '#64748B', fontWeight: '500' }}>
                                                    {addon.desc}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Cliks vs Zoho Books Cost & Feature Advantage */}
                    <div style={{ marginTop: '3.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                            <div className="cmp-header-icon-wrap" style={{ width: '36px', height: '36px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <TrendingUp size={20} />
                            </div>
                            <div>
                                <h4 style={{ fontSize: '1.25rem', fontWeight: '850', margin: 0 }}>
                                    Why Indian Businesses Choose Cliks Over Zoho Books
                                </h4>
                                <p style={{ fontSize: '0.84rem', color: '#64748B', margin: '0.2rem 0 0 0', fontWeight: '500' }}>
                                    Zoho Books charges extra recurring fees for Billpay, Expense Claims, extra Branches, and Document Scans. Cliks includes native capabilities right in your plan.
                                </p>
                            </div>
                        </div>

                        <div className="cmp-table-inner-wrap" style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontFamily: "'Inter', sans-serif" }}>
                                    <thead style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0' }}>
                                        <tr>
                                            <th style={{ width: '22%', padding: '1rem 1.5rem', fontSize: '0.84rem', fontWeight: '800', color: '#475569' }}>Feature / Module</th>
                                            <th style={{ width: '22%', padding: '1rem 1.25rem', fontSize: '0.84rem', fontWeight: '800', color: '#EF4444' }}>Zoho Books Extra Add-on Pricing</th>
                                            <th style={{ width: '56%', padding: '1rem 1.5rem', fontSize: '0.84rem', fontWeight: '800', color: '#16A34A' }}>Cliks Business Native Benefit</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {ZOHO_CLIKS_COMPARISON.map((cmp, cIdx) => (
                                            <tr key={cIdx} className={`cmp-row ${cIdx % 2 === 0 ? 'cmp-row-even' : 'cmp-row-odd'}`}>
                                                <td style={{ padding: '0.9rem 1.5rem', fontWeight: '800', fontSize: '0.9rem', color: '#1E293B' }}>
                                                    {cmp.name}
                                                </td>
                                                <td style={{ padding: '0.9rem 1.25rem', fontWeight: '750', fontSize: '0.86rem', color: '#DC2626' }}>
                                                    {cmp.zohoPrice}
                                                </td>
                                                <td style={{ padding: '0.9rem 1.5rem', fontSize: '0.85rem', color: '#064E3B', fontWeight: '600' }}>
                                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                                                        <Check size={16} style={{ color: '#16A34A', flexShrink: 0, marginTop: '0.15rem' }} />
                                                        <span>{cmp.cliksBenefit}</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Invoices History list */}
            <div className="invoices-history-card" style={{ borderRadius: '32px', padding: '2.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
                    <History size={20} className="invoices-header-icon" />
                    <h3 className="invoices-title" style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0 }}>Billing & Statement History</h3>
                </div>
                <div className="invoices-table-inner-wrap" style={{ borderRadius: '24px', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead className="invoices-thead">
                            <tr style={{ textAlign: 'left' }}>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Invoice ID</th>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Billing Date</th>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Tier Details</th>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Payment Mode</th>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase' }}>Status</th>
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', textAlign: 'right' }}>Amount Paid</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map((inv, idx) => (
                                <tr key={idx} className={`invoice-row ${idx % 2 === 0 ? 'inv-row-even' : 'inv-row-odd'}`}>
                                    <td className="invoice-id" style={{ padding: '1.25rem', fontWeight: '800' }}>{inv.id}</td>
                                    <td className="invoice-date" style={{ padding: '1.25rem', fontSize: '0.85rem', fontWeight: '500' }}>{inv.date}</td>
                                    <td className="invoice-tier" style={{ padding: '1.25rem', fontWeight: '700' }}>{inv.tier}</td>
                                    <td className="invoice-method" style={{ padding: '1.25rem', fontSize: '0.8rem', fontWeight: '600' }}><span className="invoice-method-pill">{inv.method}</span></td>
                                    <td className="invoice-status" style={{ padding: '1.25rem' }}><span className="invoice-status-pill">{inv.status}</span></td>
                                    <td className="invoice-amount" style={{ padding: '1.25rem', textAlign: 'right', fontWeight: '850' }}>{formatCurrency(inv.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 🛡 ICAI Verification Guard Modal */}
            {showIcaiGuardModal && (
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
                    <div className="icai-modal-card" style={{
                        borderRadius: '24px',
                        width: '100%',
                        maxWidth: '520px',
                        overflow: 'hidden',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
                    }}>
                        <div style={{
                            padding: '28px 28px 20px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center'
                        }}>
                            <div style={{
                                width: '64px',
                                height: '64px',
                                borderRadius: '20px',
                                background: '#FEF3C7',
                                color: '#D97706',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: '16px',
                                border: '1px solid #FDE68A'
                            }}>
                                <ShieldAlert size={34} />
                            </div>
                            <h3 style={{ fontSize: '20px', fontWeight: '850', margin: 0, letterSpacing: '-0.02em' }}>
                                Institutional ICAI Verification Required
                            </h3>
                            <p style={{ fontSize: '14px', marginTop: '10px', lineHeight: '1.6' }}>
                                You must verify your official ICAI credentials before subscribing to the <strong>FIN-PRO Advisory Suite</strong>. This ensures compliance with institutional CA standards.
                            </p>
                        </div>

                        <div className="icai-modal-info" style={{
                            padding: '16px 28px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px'
                        }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669', flexShrink: 0 }} />
                            <span style={{ fontSize: '12.5px', fontWeight: '600' }}>
                                Verification takes only a minute and unlocks multi-client auditing, direct workpapers, and client billing.
                            </span>
                        </div>

                        <div style={{
                            padding: '20px 28px',
                            display: 'flex',
                            gap: '12px',
                            justifyContent: 'flex-end'
                        }}>
                            <button
                                type="button"
                                className="icai-modal-cancel-btn"
                                onClick={() => setShowIcaiGuardModal(false)}
                                style={{
                                    padding: '11px 20px',
                                    borderRadius: '12px',
                                    fontSize: '13.5px',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                }}
                            >
                                Not Now
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowIcaiGuardModal(false);
                                    navigate('/ca?verify_icai=true');
                                }}
                                style={{
                                    padding: '11px 24px',
                                    borderRadius: '12px',
                                    background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                    color: '#FFFFFF',
                                    border: 'none',
                                    fontSize: '13.5px',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.25)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px'
                                }}
                            >
                                <span>Proceed to ICAI Verification</span>
                                <ArrowUpRight size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            )}
            </div>
        </div>
    );
};

export default BusinessSubscription;


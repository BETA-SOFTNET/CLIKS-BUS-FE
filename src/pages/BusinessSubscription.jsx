import React, { useState, useEffect } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getTrialDaysFromToken } from '../utils/subscriptionUtils';
import { 
    CreditCard, 
    Check, 
    CheckCheck,
    ArrowLeft,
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
    ExternalLink,
    PercentCircle,
    TrendingUp,
    PlusCircle,
    Filter,
    ShoppingCart,
    Plus,
    Minus,
    X,
    MapPin,
    Phone,
    Building2
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import { useCurrency, useAuth } from '../context';
import { useRegion } from '../context/RegionContext';
import { caService, profileService } from '../services';
import { 
    FULL_SUBSCRIPTION_MATRIX,
    SUBSCRIPTION_ADDONS, 
    CLIKS_OPTIONAL_ADDONS, 
    ZOHO_CLIKS_COMPARISON 
} from '../data/subscriptionMatrixData';

const BusinessSubscription = ({ defaultCheckout = false }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const isCheckoutPage = defaultCheckout || location.pathname === '/subscription/checkout';
    const { currency, formatCurrency } = useCurrency();
    const { isEU } = useRegion();
    const { user, selectedPlan: selectedTier, changePlan, startTrial, planDaysRemaining } = useAuth();
    const [activeCategory, setActiveCategory] = useState('business');
    const [betaSubCategory, setBetaSubCategory] = useState('investor'); 
    const [isProcessing, setIsProcessing] = useState(false);
    const [trialStarting, setTrialStarting] = useState(false);
    const tokenTrialDays = getTrialDaysFromToken();
    const [trialConfig, setTrialConfig] = useState({ default_trial_days: tokenTrialDays, trial_enabled: true });
    const [firmMembersCount, setFirmMembersCount] = useState(3);
    const [showIcaiGuardModal, setShowIcaiGuardModal] = useState(false);

    // Subscription & Add-ons Checkout State
    const [cartPlan, setCartPlan] = useState(() => {
        try {
            const saved = sessionStorage.getItem('cliks_checkout_plan');
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [prorationPreview, setProrationPreview] = useState(null);
    const [alignToFinancialYear, setAlignToFinancialYear] = useState(false);
    const [addonCart, setAddonCart] = useState({});
    const [cloudStorageTier, setCloudStorageTier] = useState('10gb');
    const [billingDetails, setBillingDetails] = useState({
        fullName: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        pincode: ''
    });
    const [checkoutErrors, setCheckoutErrors] = useState({});

    useEffect(() => {
        if (!user) return;
        setBillingDetails(prev => ({
            fullName: prev.fullName || user.name || user.businessName || user.username || '',
            phone: prev.phone || user.phone || user.mobile || '',
            address: prev.address || user.address || '',
            city: prev.city || user.city || '',
            state: prev.state || user.state || '',
            pincode: prev.pincode || user.pincode || ''
        }));
    }, [user]);

    useEffect(() => {
        if (isCheckoutPage && !cartPlan) {
            navigate('/subscription', { replace: true });
        }
    }, [isCheckoutPage, cartPlan, navigate]);

    const getTierRank = (planName) => {
        const n = String(planName || '').toLowerCase();
        if (n.includes('elite')) return 5;
        if (n.includes('growth')) return 4;
        if (n.includes('standard')) return 3;
        if (n.includes('micro')) return 2;
        if (n.includes('starter')) return 1;
        return 5;
    };

    const getAddonUnitPrice = (addon) => {
        if (!addon) return 0;
        if (addon.id === 'cloud_storage' && Array.isArray(addon.options)) {
            const opt = addon.options.find(o => o.id === cloudStorageTier) || addon.options[0];
            return opt?.yearly || 0;
        }
        return Number(addon.unitPriceYearly ?? addon.unitPriceMonthly ?? 0);
    };

    const updateAddonQty = (addon, delta) => {
        setAddonCart(prev => {
            const current = prev[addon.id] || 0;
            const maxQty = addon.maxQty || 99;
            const next = Math.max(0, Math.min(maxQty, current + delta));
            const updated = { ...prev };
            if (next === 0) {
                delete updated[addon.id];
            } else {
                updated[addon.id] = next;
            }
            return updated;
        });
    };

    const selectedAddonCount = Object.values(addonCart).reduce((sum, q) => sum + (Number(q) || 0), 0);

    const addonsSubtotal = CLIKS_OPTIONAL_ADDONS.reduce((sum, addon) => {
        const qty = addonCart[addon.id] || 0;
        if (!qty) return sum;
        return sum + getAddonUnitPrice(addon) * qty;
    }, 0);

    const getPlanBasePrice = (tier) => {
        if (!tier) return 0;
        if (tier.name === 'Fin-Pro Firm') {
            return 1499 + Math.max(0, firmMembersCount - 3) * 299;
        }
        return Number(tier.priceAnnually || tier.price || 0);
    };

    const computeFinancialYearCycleClient = (annualPriceExclGst) => {
        const price = Number(annualPriceExclGst) || 0;
        const d = new Date();
        const MS_PER_DAY = 24 * 60 * 60 * 1000;
        const todayUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        const y = d.getUTCFullYear();
        const m = d.getUTCMonth();
        const day = d.getUTCDate();

        let nextApr1Utc;
        let prevApr1Utc;
        if (m === 3 && day === 1) {
            nextApr1Utc = todayUtc;
            prevApr1Utc = Date.UTC(y - 1, 3, 1);
        } else if (m < 3) {
            nextApr1Utc = Date.UTC(y, 3, 1);
            prevApr1Utc = Date.UTC(y - 1, 3, 1);
        } else {
            nextApr1Utc = Date.UTC(y + 1, 3, 1);
            prevApr1Utc = Date.UTC(y, 3, 1);
        }

        const nextApr1Date = new Date(nextApr1Utc);
        const finalExpiryUtc = Date.UTC(nextApr1Date.getUTCFullYear() + 1, 3, 1);
        const stubDays = Math.max(0, Math.round((nextApr1Utc - todayUtc) / MS_PER_DAY));
        const daysInStubYear = Math.max(365, Math.round((nextApr1Utc - prevApr1Utc) / MS_PER_DAY));
        const fullYearDays = Math.max(365, Math.round((finalExpiryUtc - nextApr1Utc) / MS_PER_DAY));
        const stubAmount = stubDays > 0 ? Math.round(price * (stubDays / daysInStubYear) * 100) / 100 : 0;
        const fullYearAmount = Math.round(price * 100) / 100;
        const payableExclGst = Math.round((stubAmount + fullYearAmount) * 100) / 100;

        return {
            isFyAligned: true,
            stubDays,
            totalCycleDays: stubDays + fullYearDays,
            stubAmount,
            fullYearAmount,
            payableExclGst,
            newExpiryDate: new Date(finalExpiryUtc).toISOString(),
            startDate: new Date(todayUtc).toISOString()
        };
    };

    useEffect(() => {
        profileService.getTrialConfig()
            .then((res) => {
                const cfg = res?.data || res;
                if (cfg && (cfg.default_trial_days || cfg.trial_enabled !== undefined)) {
                    setTrialConfig({
                        default_trial_days: tokenTrialDays,
                        trial_enabled: cfg.trial_enabled !== false && cfg.trial_enabled !== 'false'
                    });
                }
            })
            .catch(() => {});
    }, []);

    const handleStartTrial = async () => {
        if (!user) {
            const redirectUri = `${window.location.origin}/subscription?plan=trial`;
            window.location.href = `https://www.b2auth.com?client_id=cliks-business&redirect_uri=${encodeURIComponent(redirectUri)}`;
            return;
        }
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

    useEffect(() => {
        if (!user) return;
        const params = new URLSearchParams(window.location.search);
        const planParam = params.get('plan');
        if (!planParam) return;
        params.delete('plan');
        const cleanSearch = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`);
        if (planParam === 'trial') {
            handleStartTrial();
        } else {
            const allTiers = [...(tiers || []), ...(caTiers || [])];
            const matched = allTiers.find(t => t.id === planParam || t.name === planParam);
            if (matched) {
                handleUpgrade(matched);
            }
        }
    }, [user]);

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
        if (!user) {
            const redirectUri = `${window.location.origin}/subscription?plan=${encodeURIComponent(tier?.id || tier?.name || '')}`;
            window.location.href = `https://www.b2auth.com?client_id=cliks-business&redirect_uri=${encodeURIComponent(redirectUri)}`;
            return;
        }
        if (tier.name === selectedTier) return;

        // Prevent downgrades below current active paid plan
        const currentPlanCheck = activeCategory === 'business'
            ? (selectedTier === 'Trial Plan' || String(user?.tier || '').toLowerCase().includes('trial')
                ? 'Trial Plan'
                : (user?.active_subscriptions?.business?.plan || user?.tier || selectedTier || 'Free Plan'))
            : selectedTier;
        const isTrialOrFreeCheck = !currentPlanCheck || /trial|free/i.test(String(currentPlanCheck));
        if (!isTrialOrFreeCheck && activeCategory === 'business') {
            const curRank = getTierRank(currentPlanCheck);
            const tgtRank = getTierRank(tier.name);
            if (curRank > 0 && tgtRank > 0 && tgtRank < curRank) {
                return;
            }
        }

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
        
        setProrationPreview(null);
        setAlignToFinancialYear(false);
        setCheckoutErrors({});
        setCartPlan(tier);
        try {
            sessionStorage.setItem('cliks_checkout_plan', JSON.stringify(tier));
        } catch {}

        // Fetch day-exact proration preview from backend (normal cycle by default)
        const targetCategory = isFinProTier ? 'fin_pro' : (activeCategory === 'investor' ? 'investor' : (activeCategory === 'poster' ? 'poster' : 'business'));
        const newPlanPrice = getPlanBasePrice(tier);
        apiClient.post('/profile/subscription/preview-switch', {
            category: targetCategory,
            newPlanName: tier.name,
            newPlanPrice,
            billingCycle: 'yearly'
        }).then(res => {
            const data = res?.data?.data || res?.data || res;
            if (data && data.newPlanName) {
                setProrationPreview(data);
            }
        }).catch(() => {});

        navigate('/subscription/checkout');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleToggleFyCycle = async (checked) => {
        setAlignToFinancialYear(checked);
        if (!cartPlan) return;
        const isFinProTier = (cartPlan.name && cartPlan.name.startsWith('Fin-Pro')) || activeCategory === 'ca';
        const targetCategory = isFinProTier ? 'fin_pro' : (activeCategory === 'investor' ? 'investor' : (activeCategory === 'poster' ? 'poster' : 'business'));
        try {
            const res = await apiClient.post('/profile/subscription/preview-switch', {
                category: targetCategory,
                newPlanName: cartPlan.name,
                newPlanPrice: getPlanBasePrice(cartPlan),
                addonsSubtotal,
                billingCycle: checked ? 'fy_annual' : 'yearly'
            });
            const data = res?.data?.data || res?.data || res;
            if (data && data.newPlanName) {
                setProrationPreview(data);
            }
        } catch (_) {}
    };

    const validateBillingDetails = () => {
        const errors = {};
        const cleanPhone = String(billingDetails.phone || '').replace(/\D/g, '');
        if (!cleanPhone || cleanPhone.length < 10) {
            errors.phone = 'Please enter a valid 10-digit phone number.';
        }
        if (!String(billingDetails.address || '').trim()) {
            errors.address = 'Please enter your billing street address.';
        }
        if (!String(billingDetails.city || '').trim()) {
            errors.city = 'City is required.';
        }
        if (!String(billingDetails.state || '').trim()) {
            errors.state = 'State is required.';
        }
        if (!String(billingDetails.pincode || '').trim() || !/^\d{6}$/.test(String(billingDetails.pincode || '').trim())) {
            errors.pincode = 'Enter a valid 6-digit pincode.';
        }
        setCheckoutErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const executeGatewayPayment = async () => {
        if (!cartPlan) return;
        if (!validateBillingDetails()) {
            return;
        }
        const planBase = getPlanBasePrice(cartPlan);
        const combinedAnnual = planBase + addonsSubtotal;
        const fyFallback = alignToFinancialYear ? computeFinancialYearCycleClient(combinedAnnual) : null;
        const canUseServerFy = prorationPreview?.isFyAligned && Math.abs(Number(prorationPreview?.fullYearAmount || 0) - combinedAnnual) < 0.01;
        const effectiveFyData = alignToFinancialYear
            ? (canUseServerFy ? prorationPreview : fyFallback)
            : null;
        const isFyActive = Boolean(alignToFinancialYear && !prorationPreview?.isProratedUpgrade && effectiveFyData?.isFyAligned);
        const subtotalExclGst = prorationPreview?.isProratedUpgrade
            ? Number(prorationPreview.payableExclGst) + addonsSubtotal
            : (isFyActive ? Number(effectiveFyData.payableExclGst) : combinedAnnual);
        const gstAmount = Math.round(subtotalExclGst * 0.18 * 100) / 100;
        const totalWithGst = Math.round((subtotalExclGst + gstAmount) * 100) / 100;

        const selectedAddonsPayload = CLIKS_OPTIONAL_ADDONS
            .filter(a => (addonCart[a.id] || 0) > 0)
            .map(a => ({
                id: a.id,
                name: a.name,
                quantity: addonCart[a.id],
                unitPrice: getAddonUnitPrice(a),
                ...(a.id === 'cloud_storage' ? { storageTier: cloudStorageTier } : {})
            }));

        try {
            setIsProcessing(true);
            const generatedOrderId = `SUB_${Date.now()}_${Math.floor(Math.random() * 999)}`;
            let paymentSessionId = null;

            if (isEU) {
                const stripeRes = await apiClient.post('/payments/create-stripe-session', {
                    amount: totalWithGst,
                    currency: (currency?.code || 'EUR').toLowerCase(),
                    planName: cartPlan.name,
                    successUrl: `${window.location.origin}/subscription/success?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
                    cancelUrl: `${window.location.origin}/subscription?cancelled=true`,
                    customerEmail: billingDetails?.email || user?.email
                });
                const checkoutUrl = stripeRes?.data?.checkoutUrl || stripeRes?.checkoutUrl;
                if (!checkoutUrl) {
                    throw new Error('Stripe checkout URL was not returned.');
                }
                window.location.href = checkoutUrl;
                return;
            }

            const backendData = await apiClient.post('/payments/create-order', {
                amount: totalWithGst,
                orderId: generatedOrderId,
                currency: currency?.code || 'INR',
                planName: cartPlan.name,
                addons: selectedAddonsPayload,
                subtotalExclGst,
                gstAmount,
                billingDetails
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
                await changePlan(cartPlan.name, null, {
                    addons: selectedAddonsPayload,
                    totalPaid: totalWithGst,
                    gstAmount,
                    planBasePrice: planBase,
                    billingDetails,
                    ...((prorationPreview?.isProratedUpgrade && prorationPreview?.keepsOriginalExpiry) || (isFyActive && prorationPreview?.newExpiryDate) ? {
                        preserveExpiryDate: prorationPreview.newExpiryDate,
                        preserveStartDate: prorationPreview.startDate,
                        remainingDays: prorationPreview.remainingDays || prorationPreview.totalCycleDays
                    } : {})
                });
                try {
                    sessionStorage.removeItem('cliks_checkout_plan');
                    sessionStorage.setItem('cliks_payment_success', JSON.stringify({
                        planName: cartPlan.name,
                        orderId: generatedOrderId,
                        amountPaid: totalWithGst
                    }));
                } catch {}
                setAddonCart({});
                setCartPlan(null);
                setProrationPreview(null);
                setAlignToFinancialYear(false);
                navigate('/subscription/payment-success');
            }

        } catch (err) {
            console.warn("[CASHFREE GATEWAY LOGGER]:", err.message);
            const shouldSimulate = await customConfirm(
                `🚨 [CASHFREE GATEWAY ERROR]\n\n` +
                `Transaction Handshake Failed: ${err.message}\n\n` +
                `Would you like to simulate a SUCCESSFUL Gateway callback anyway to test UI loading logic?`
            );

            if (shouldSimulate) {
                await changePlan(cartPlan.name, null, {
                    addons: selectedAddonsPayload,
                    totalPaid: totalWithGst,
                    gstAmount,
                    planBasePrice: planBase,
                    billingDetails,
                    ...((prorationPreview?.isProratedUpgrade && prorationPreview?.keepsOriginalExpiry) || (isFyActive && prorationPreview?.newExpiryDate) ? {
                        preserveExpiryDate: prorationPreview.newExpiryDate,
                        preserveStartDate: prorationPreview.startDate,
                        remainingDays: prorationPreview.remainingDays || prorationPreview.totalCycleDays
                    } : {})
                });
                try {
                    sessionStorage.removeItem('cliks_checkout_plan');
                    sessionStorage.setItem('cliks_payment_success', JSON.stringify({
                        planName: cartPlan.name,
                        orderId: `SIM_${Date.now()}`,
                        amountPaid: totalWithGst
                    }));
                } catch {}
                setAddonCart({});
                setCartPlan(null);
                setProrationPreview(null);
                setAlignToFinancialYear(false);
                navigate('/subscription/payment-success');
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const allTiers = {
        business: [
            {
                name: 'Starter Plan',
                priceAnnually: 2988,
                originalPrice: 2499,
                desc: 'Starter subscription for micro shops & single-branch stores.',
                icon: Store,
                color: '#059669',
                badge: 'Tier 1: Starter (₹249/mo)',
                features: [
                    'Sub-IDs Locked • 5,000 Sales Invoices & 2,500 Purchase Bills / yr',
                    'Active Stock SKUs & Product Master (HSN/Barcode)',
                    'Basic Purchase Bills, Suppliers & Customer CRM Directory',
                    'Simple Billing & Fixed Basic Invoice Templates',
                    'Low Stock SKU Alerts & Monthly Reports (up to 3)',
                    'Unlimited Transactions, 2 Financial Groups & 5 Wallets'
                ]
            },
            {
                name: 'Micro Plan',
                priceAnnually: 6996,
                originalPrice: 4999,
                desc: 'Ideal for emerging single-branch retail & growing SMBs.',
                icon: ShieldCheck,
                color: '#16A34A',
                badge: 'Tier 2: Micro (₹583/mo)',
                features: [
                    'Sub-IDs Locked • 15,000 Sales Invoices & 7,500 Purchase Bills / yr',
                    '1 Primary Bank Account, P&L Only & Offline CSV/PDF GSTR',
                    'Basic POs, Purchase/Sales Returns & Delivery Challan',
                    'Custom Invoice Templates, Warranty & Marketing (5/day)',
                    'Basic HR (5 Staff), Leaves, Reimbursements & Auto Payroll',
                    'Basic POS Terminal, Sold by Weight & 1 Thermal Format'
                ]
            },
            {
                name: 'Standard Plan',
                priceAnnually: 10788,
                originalPrice: 7999,
                desc: 'Designed for multi-branch retail, full PO workflows & automated compliance.',
                icon: Award,
                color: '#2563EB',
                badge: 'Tier 3: Standard (₹899/mo)',
                features: [
                    '1 Sub-ID • 30,000 Sales Invoices & 15,000 Purchase Bills / yr',
                    'Live E-Invoicing (3,600/yr) & Live E-Way Bills (1,080/yr)',
                    'Full P&L & Balance Sheet, 3 Bank Accounts, BRS & Basic Auditor',
                    'Request Stock, Full POs & Connected Suppliers/Customers',
                    '2 Invoice Prefixes, Loyalty Points (Full) & Marketing (10/day)',
                    '10 Staff (HR & Auto Payroll), Warehouses & POS (2 Thermal Formats)'
                ]
            },
            {
                name: 'Growth Plan',
                priceAnnually: 17988,
                originalPrice: 12499,
                desc: 'Built for scaling businesses and multi-site operations.',
                icon: Zap,
                color: '#064E3B',
                badge: 'Tier 4: Growth (₹1,499/mo)',
                features: [
                    '3 Sub-IDs • 50,000 Sales Invoices & 25,000 Purchase Bills / yr',
                    'Live E-Invoicing (7,200/yr) & Live E-Way Bills (1,800/yr)',
                    '5 Bank Accounts, BRS Rules, Transaction Locking & GSTR-1, 2B, 3B + IMS',
                    'POs + Landed Cost, 3 Invoice Prefixes & Remove Branding',
                    '25 Staff (Advanced HR & Auto Payroll) & Warehouses/Godowns',
                    'Advanced POS + Basic Kiosk Mode, Custom Thermal & Manual RECON'
                ]
            },
            {
                name: 'Elite Suite',
                priceAnnually: 29988,
                originalPrice: 19999,
                desc: 'Absolute control for national distribution networks.',
                icon: Crown,
                color: '#0D9488',
                badge: 'Tier 5: Elite (₹2,499/mo)',
                features: [
                    '5 Sub-IDs • 1,00,000 Sales Invoices & 50,000 Purchase Bills / yr',
                    'Live E-Invoicing (10,800/yr) & Live E-Way Bills (3,600/yr)',
                    '10 Bank Accounts, Multi-Bank Auto-Rules & Full Activity Audit Log',
                    'Full White-Label, Unlimited Custom Prefixes & Vendor Portal',
                    '100 Staff (Elite HR & Payroll Sync to Accounts) & Warehouses',
                    'Customizable Kiosk Mode, Weigh Scale Sync & Auto-RECON'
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

        const bizSub = user?.active_subscriptions?.business;
        const purchasedAddons = Array.isArray(bizSub?.addons) ? bizSub.addons : [];
        if (bizSub?.totalPaid !== undefined && bizSub?.totalPaid !== null) {
            amount = Number(bizSub.totalPaid) || amount;
        }
        const tierLabel = purchasedAddons.length > 0
            ? `${user.tier} + ${purchasedAddons.map(a => `${a.name} (x${a.quantity})`).join(', ')}`
            : user.tier;

        const billingDate = user.updated_at ? new Date(user.updated_at) : new Date();
        const invoiceNo = bizSub?.invoiceId || `INV-${billingDate.getFullYear()}-${String(billingDate.getMonth() + 1).padStart(2, '0')}${String(billingDate.getDate()).padStart(2, '0')}`;

        return [
            { 
                id: invoiceNo,
                date: billingDate.toISOString().split('T')[0], 
                tier: tierLabel,
                planName: user.tier,
                billingCycle: bizSub?.billingCycle || 'Annual',
                addons: purchasedAddons,
                amount: amount, 
                status: 'Paid', 
                method: bizSub?.paymentMethod || 'Cashfree PG' 
            }
        ];
    };

    const invoices = getDynamicInvoices();

    const handleViewBillPdf = async (inv) => {
        try {
            const pdfDoc = await PDFDocument.create();
            const page = pdfDoc.addPage([595.28, 841.89]); // A4
            const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
            const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

            const { width, height } = page.getSize();
            const margin = 48;
            let y = height - 56;

            // Header bar
            page.drawRectangle({
                x: margin,
                y: y - 48,
                width: width - margin * 2,
                height: 60,
                color: rgb(0.02, 0.31, 0.23)
            });
            page.drawText('CLIKS BUSINESS', {
                x: margin + 18,
                y: y - 16,
                size: 16,
                font: fontBold,
                color: rgb(1, 1, 1)
            });
            page.drawText('SUBSCRIPTION TAX INVOICE / PAYMENT RECEIPT', {
                x: margin + 18,
                y: y - 34,
                size: 9,
                font: fontRegular,
                color: rgb(0.82, 0.98, 0.9)
            });
            y -= 78;

            // Invoice Meta & Billed To
            page.drawText(`Invoice No: ${inv.id}`, { x: margin, y, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
            page.drawText(`Billing Date: ${inv.date}`, { x: width - margin - 160, y, size: 10, font: fontRegular, color: rgb(0.28, 0.33, 0.41) });
            y -= 18;
            page.drawText(`Status: ${inv.status}`, { x: margin, y, size: 10, font: fontBold, color: rgb(0.02, 0.59, 0.41) });
            page.drawText(`Payment Mode: ${inv.method}`, { x: width - margin - 160, y, size: 10, font: fontRegular, color: rgb(0.28, 0.33, 0.41) });
            y -= 28;

            // Billed To Box
            const custName = user?.business_name || user?.name || user?.username || 'Business Account';
            const custEmail = user?.email || '';
            const custPhone = billingDetails?.phone || user?.phone || '';
            const custAddr = [billingDetails?.address, billingDetails?.city, billingDetails?.state, billingDetails?.pincode].filter(Boolean).join(', ');

            page.drawRectangle({
                x: margin,
                y: y - 64,
                width: width - margin * 2,
                height: 70,
                color: rgb(0.97, 0.98, 0.99),
                borderColor: rgb(0.89, 0.91, 0.94),
                borderWidth: 1
            });
            page.drawText('BILLED TO', { x: margin + 12, y: y - 10, size: 8, font: fontBold, color: rgb(0.39, 0.45, 0.55) });
            page.drawText(custName, { x: margin + 12, y: y - 24, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
            if (custEmail || custPhone) {
                page.drawText([custEmail, custPhone].filter(Boolean).join('  |  '), { x: margin + 12, y: y - 38, size: 9, font: fontRegular, color: rgb(0.28, 0.33, 0.41) });
            }
            if (custAddr) {
                page.drawText(custAddr.slice(0, 85), { x: margin + 12, y: y - 52, size: 9, font: fontRegular, color: rgb(0.28, 0.33, 0.41) });
            }
            y -= 92;

            // Purchased Items Header
            page.drawRectangle({
                x: margin,
                y: y - 22,
                width: width - margin * 2,
                height: 24,
                color: rgb(0.95, 0.96, 0.98)
            });
            page.drawText('PURCHASED ITEM / PLAN DESCRIPTION', { x: margin + 12, y: y - 14, size: 8.5, font: fontBold, color: rgb(0.28, 0.33, 0.41) });
            page.drawText('QTY', { x: width - margin - 140, y: y - 14, size: 8.5, font: fontBold, color: rgb(0.28, 0.33, 0.41) });
            page.drawText('AMOUNT (INR)', { x: width - margin - 80, y: y - 14, size: 8.5, font: fontBold, color: rgb(0.28, 0.33, 0.41) });
            y -= 36;

            const addonsList = Array.isArray(inv.addons) ? inv.addons : [];
            const addonsSum = addonsList.reduce((acc, a) => acc + (Number(a.totalPrice ?? (Number(a.price || 0) * Number(a.quantity || 1))) || 0), 0);
            const basePlanAmt = Math.max(0, (Number(inv.amount) || 0) - addonsSum);

            // Base Plan row
            page.drawText(`${inv.planName || inv.tier} (${inv.billingCycle || 'Annual'} Cycle)`, { x: margin + 12, y, size: 10, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
            page.drawText('1', { x: width - margin - 135, y, size: 10, font: fontRegular, color: rgb(0.06, 0.09, 0.16) });
            page.drawText(`Rs. ${basePlanAmt.toLocaleString('en-IN')}`, { x: width - margin - 80, y, size: 10, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
            y -= 22;

            // Add-ons rows
            for (const addon of addonsList) {
                const aQty = Number(addon.quantity || 1);
                const aTotal = Number(addon.totalPrice ?? (Number(addon.price || 0) * aQty)) || 0;
                page.drawText(`Add-on: ${addon.name || 'Workspace Add-on'}`, { x: margin + 12, y, size: 9.5, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
                page.drawText(String(aQty), { x: width - margin - 135, y, size: 9.5, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
                page.drawText(`Rs. ${aTotal.toLocaleString('en-IN')}`, { x: width - margin - 80, y, size: 9.5, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
                y -= 20;
            }

            // Divider & Total
            y -= 6;
            page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: rgb(0.82, 0.85, 0.9) });
            y -= 22;
            page.drawText('TOTAL AMOUNT PAID', { x: margin + 12, y, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
            page.drawText(`Rs. ${Number(inv.amount || 0).toLocaleString('en-IN')}`, { x: width - margin - 88, y, size: 12, font: fontBold, color: rgb(0.02, 0.47, 0.34) });

            // Footer
            page.drawText('This is a computer-generated subscription receipt from Cliks Business.', {
                x: margin,
                y: 54,
                size: 8.5,
                font: fontRegular,
                color: rgb(0.45, 0.5, 0.58)
            });

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener,noreferrer');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            console.error('[Subscription Bill PDF Error]', err);
            alert('Unable to open subscription bill PDF. Please try again.');
        }
    };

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
        { feature: 'Live E-Invoicing (IRN/QR)', icon: FileCheck, micro: '❌', starter: '❌', standard: '3,600/year', growth: '7,200/year', elite: '10,800/year' },
        { feature: 'Live E-Way Bills', icon: FileCheck, micro: '❌', starter: '❌', standard: '1,080/year', growth: '1,800/year', elite: '3,600/year' },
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

        // Locked / Excluded values -> plain black hyphen
        if (strVal.includes('❌') || strVal.toLowerCase().includes('locked') || strVal.toLowerCase().includes('excluded')) {
            return (
                <span style={{ color: '#0F172A', fontWeight: '700', fontSize: '0.95rem' }}>
                    -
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

            {isCheckoutPage && cartPlan ? (() => {
                const planBase = getPlanBasePrice(cartPlan);
                const planRank = getTierRank(cartPlan.name);
                const combinedAnnual = planBase + addonsSubtotal;
                const fyFallback = alignToFinancialYear ? computeFinancialYearCycleClient(combinedAnnual) : null;
                const canUseServerFy = prorationPreview?.isFyAligned && Math.abs(Number(prorationPreview?.fullYearAmount || 0) - combinedAnnual) < 0.01;
                const effectiveFyData = alignToFinancialYear
                    ? (canUseServerFy ? prorationPreview : fyFallback)
                    : null;
                const isFyActive = Boolean(alignToFinancialYear && !prorationPreview?.isProratedUpgrade && effectiveFyData?.isFyAligned);
                const effectivePlanCharge = prorationPreview?.isProratedUpgrade
                    ? Number(prorationPreview.payableExclGst)
                    : planBase;
                const subtotalExclGst = prorationPreview?.isProratedUpgrade
                    ? effectivePlanCharge + addonsSubtotal
                    : (isFyActive ? Number(effectiveFyData.payableExclGst) : combinedAnnual);
                const gstAmount = Math.round(subtotalExclGst * 0.18 * 100) / 100;
                const totalWithGst = Math.round((subtotalExclGst + gstAmount) * 100) / 100;

                return (
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '2.5rem', paddingRight: '4px' }}>
                        <style>{`
                            .checkout-grid {
                                display: grid;
                                grid-template-columns: minmax(0, 1.45fr) minmax(320px, 0.9fr);
                                gap: 1.5rem;
                                align-items: start;
                            }
                            @media (max-width: 960px) {
                                .checkout-grid {
                                    grid-template-columns: 1fr !important;
                                }
                            }
                        `}</style>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {/* Checkout Page Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                                    <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                                        <ShoppingCart size={20} />
                                    </div>
                                    <h1 className="subscription-title" style={{ fontSize: '1.85rem', fontWeight: '850', margin: 0 }}>Subscription Checkout</h1>
                                </div>
                                <p className="subscription-subtitle" style={{ fontWeight: '500', margin: 0 }}>
                                    Customize add-ons, choose your billing cycle, enter billing details, and confirm your order.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate('/subscription')}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '0.6rem 1.05rem',
                                    borderRadius: '12px',
                                    border: '1px solid #CBD5E1',
                                    background: '#FFFFFF',
                                    color: '#0F172A',
                                    fontSize: '0.84rem',
                                    fontWeight: '750',
                                    cursor: 'pointer'
                                }}
                            >
                                <ArrowLeft size={15} /> Back to Plans
                            </button>
                        </div>

                        {/* 2-Column Checkout Layout */}
                        <div className="checkout-grid">
                            {/* Left Column: Plan, Billing Cycle, Add-ons, Address & Phone */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {/* 1. Selected Plan */}
                                <div style={{ background: '#FFFFFF', borderRadius: '20px', padding: '1.35rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Selected Plan</span>
                                            <div style={{ fontSize: '1.2rem', fontWeight: '900', color: '#064E3B', marginTop: '2px' }}>{cartPlan.name}</div>
                                            <div style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>Annual Billing • Excl. of 18% GST</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '1.35rem', fontWeight: '900', color: '#064E3B' }}>{formatCurrency(planBase)}</div>
                                            <button
                                                type="button"
                                                onClick={() => navigate('/subscription')}
                                                style={{ marginTop: '4px', background: 'none', border: 'none', color: '#0284C7', fontSize: '0.78rem', fontWeight: '750', cursor: 'pointer', padding: 0 }}
                                            >
                                                Change Plan
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Billing Cycle Option */}
                                <div style={{ background: '#FFFFFF', borderRadius: '20px', padding: '1.35rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
                                        <Calendar size={18} color="#0F766E" />
                                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>Billing Cycle</h3>
                                    </div>

                                    {prorationPreview?.isProratedUpgrade ? (
                                        <div style={{ fontSize: '0.82rem', fontWeight: '750', color: '#0F766E', background: '#CCFBF1', padding: '0.75rem 1rem', borderRadius: '12px' }}>
                                            Day-Exact Proration ({prorationPreview.remainingDays} / {prorationPreview.totalCycleDays} days remaining • Keeps expiry {new Date(prorationPreview.newExpiryDate).toLocaleDateString()})
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                            <div style={{
                                                padding: '0.75rem 1rem',
                                                borderRadius: '12px',
                                                background: !alignToFinancialYear ? '#F0FDF4' : '#F8FAFC',
                                                border: !alignToFinancialYear ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                                                fontSize: '0.82rem',
                                                color: '#064E3B',
                                                fontWeight: '700'
                                            }}>
                                                Standard 1-Year Subscription (12 Months from today)
                                            </div>
                                            <label style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                gap: '10px',
                                                padding: '0.85rem 1rem',
                                                borderRadius: '12px',
                                                background: alignToFinancialYear ? '#ECFDF5' : '#FFFFFF',
                                                border: alignToFinancialYear ? '1.5px solid #10B981' : '1px solid #CBD5E1',
                                                cursor: 'pointer'
                                            }}>
                                                <input
                                                    type="checkbox"
                                                    checked={alignToFinancialYear}
                                                    onChange={(e) => handleToggleFyCycle(e.target.checked)}
                                                    style={{ marginTop: '3px', width: '16px', height: '16px', accentColor: '#059669', cursor: 'pointer' }}
                                                />
                                                <div style={{ fontSize: '0.8rem', lineHeight: 1.45, color: '#334155' }}>
                                                    <div style={{ fontWeight: '800', color: '#064E3B' }}>
                                                        {isEU
                                                            ? 'Align Billing Cycle to Calendar Year (Jan 1 – Dec 31)'
                                                            : 'Align Billing Cycle to Indian Financial Year (April 1 – March 31)'}
                                                    </div>
                                                    <div style={{ color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
                                                        {isEU
                                                            ? 'Optional: Check this box to align your renewal to January 1 plus 1 full calendar year. Leave unchecked for a normal 1-year subscription.'
                                                            : 'Optional: Check this box to add prorated days from today until the upcoming April 1 plus 1 full Financial Year (April 1 to next April 1). Leave unchecked for a normal 1-year subscription.'}
                                                    </div>
                                                </div>
                                            </label>
                                        </div>
                                    )}
                                </div>

                                {/* 3. Optional Capability Add-ons */}
                                <div style={{ background: '#FFFFFF', borderRadius: '20px', padding: '1.35rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '0.35rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <PlusCircle size={18} color="#059669" />
                                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>Optional Capability Add-ons</h3>
                                        </div>
                                        {selectedAddonCount > 0 && (
                                            <span style={{ fontSize: '0.72rem', fontWeight: '800', padding: '3px 10px', borderRadius: '999px', background: '#DCFCE7', color: '#166534' }}>
                                                {selectedAddonCount} Selected
                                            </span>
                                        )}
                                    </div>
                                    <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '0 0 1rem 0', fontWeight: '500' }}>
                                        Scale seats, locations, or compliance calls on demand without having to force-upgrade your core subscription.
                                    </p>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '0.85rem' }}>
                                        {CLIKS_OPTIONAL_ADDONS.map(addon => {
                                            const qty = addonCart[addon.id] || 0;
                                            const isEligible = !addon.minTierRank || planRank >= addon.minTierRank;
                                            const unitPrice = getAddonUnitPrice(addon);
                                            return (
                                                <div key={addon.id} style={{
                                                    padding: '1rem',
                                                    borderRadius: '16px',
                                                    border: qty > 0 ? '2px solid #10B981' : '1px solid #E2E8F0',
                                                    background: !isEligible ? '#F8FAFC' : (qty > 0 ? '#F0FDF4' : '#FFFFFF'),
                                                    opacity: isEligible ? 1 : 0.65,
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    justifyContent: 'space-between',
                                                    gap: '0.75rem',
                                                    boxShadow: qty > 0 ? '0 6px 16px rgba(16, 185, 129, 0.12)' : '0 2px 6px rgba(15, 23, 42, 0.02)',
                                                    transition: 'all 0.2s ease'
                                                }}>
                                                    <div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '4px' }}>
                                                            <div style={{ fontSize: '0.9rem', fontWeight: '850', color: '#0F172A', lineHeight: 1.3 }}>{addon.name}</div>
                                                            {!isEligible && addon.minTier && (
                                                                <span style={{ fontSize: '0.66rem', fontWeight: '800', padding: '2px 7px', borderRadius: '999px', background: '#E2E8F0', color: '#475569', whiteSpace: 'nowrap' }}>
                                                                    {addon.minTier}+
                                                                </span>
                                                            )}
                                                        </div>
                                                        {addon.desc && (
                                                            <div style={{ fontSize: '0.75rem', color: '#64748B', lineHeight: 1.4 }}>{addon.desc}</div>
                                                        )}
                                                        {addon.id === 'cloud_storage' && isEligible && (
                                                            <select
                                                                value={cloudStorageTier}
                                                                onChange={(e) => setCloudStorageTier(e.target.value)}
                                                                style={{ marginTop: '8px', width: '100%', fontSize: '0.75rem', fontWeight: '700', padding: '5px 8px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A' }}
                                                            >
                                                                {addon.options.map(opt => (
                                                                    <option key={opt.id} value={opt.id}>
                                                                        {opt.label} — {formatCurrency(opt.yearly)}/yr
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        )}
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '0.65rem', borderTop: '1px dashed #E2E8F0' }}>
                                                        <div>
                                                            <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#064E3B' }}>{formatCurrency(unitPrice)}</span>
                                                            <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '600' }}> / {addon.unitLabel || 'unit'} / yr</span>
                                                        </div>
                                                        {!isEligible ? (
                                                            <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#94A3B8' }}>Locked in tier</span>
                                                        ) : qty === 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => updateAddonQty(addon, 1)}
                                                                style={{ padding: '5px 12px', borderRadius: '10px', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#065F46', fontSize: '0.76rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                                            >
                                                                <Plus size={13} /> Add
                                                            </button>
                                                        ) : (
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#FFFFFF', border: '1px solid #10B981', borderRadius: '10px', padding: '2px 6px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => updateAddonQty(addon, -1)}
                                                                    style={{ width: '22px', height: '22px', borderRadius: '6px', border: 'none', background: '#F1F5F9', color: '#065F46', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                                                >
                                                                    <Minus size={12} />
                                                                </button>
                                                                <span style={{ fontSize: '0.8rem', fontWeight: '850', minWidth: '16px', textAlign: 'center', color: '#064E3B' }}>{qty}</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => updateAddonQty(addon, 1)}
                                                                    disabled={addon.maxQty && qty >= addon.maxQty}
                                                                    style={{ width: '22px', height: '22px', borderRadius: '6px', border: 'none', background: '#059669', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: (addon.maxQty && qty >= addon.maxQty) ? 'not-allowed' : 'pointer', opacity: (addon.maxQty && qty >= addon.maxQty) ? 0.45 : 1 }}
                                                                >
                                                                    <Plus size={12} />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* 4. Billing Address & Phone Number */}
                                <div style={{ background: '#FFFFFF', borderRadius: '20px', padding: '1.35rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
                                        <MapPin size={18} color="#059669" />
                                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>Billing Address &amp; Contact Details</h3>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                Full Name / Business Name
                                            </label>
                                            <input
                                                type="text"
                                                value={billingDetails.fullName}
                                                onChange={(e) => setBillingDetails(prev => ({ ...prev, fullName: e.target.value }))}
                                                placeholder="Enter name or business name"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                Phone Number *
                                            </label>
                                            <input
                                                type="tel"
                                                value={billingDetails.phone}
                                                onChange={(e) => {
                                                    setBillingDetails(prev => ({ ...prev, phone: e.target.value }));
                                                    if (checkoutErrors.phone) setCheckoutErrors(prev => ({ ...prev, phone: '' }));
                                                }}
                                                placeholder="10-digit mobile number"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: checkoutErrors.phone ? '1px solid #DC2626' : '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                                            />
                                            {checkoutErrors.phone && <div style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '600', marginTop: '3px' }}>{checkoutErrors.phone}</div>}
                                        </div>
                                        <div style={{ gridColumn: '1 / -1' }}>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                Billing Street Address *
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={billingDetails.address}
                                                onChange={(e) => {
                                                    setBillingDetails(prev => ({ ...prev, address: e.target.value }));
                                                    if (checkoutErrors.address) setCheckoutErrors(prev => ({ ...prev, address: '' }));
                                                }}
                                                placeholder="Building, street, area"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: checkoutErrors.address ? '1px solid #DC2626' : '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
                                            />
                                            {checkoutErrors.address && <div style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '600', marginTop: '3px' }}>{checkoutErrors.address}</div>}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                City *
                                            </label>
                                            <input
                                                type="text"
                                                value={billingDetails.city}
                                                onChange={(e) => {
                                                    setBillingDetails(prev => ({ ...prev, city: e.target.value }));
                                                    if (checkoutErrors.city) setCheckoutErrors(prev => ({ ...prev, city: '' }));
                                                }}
                                                placeholder="City"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: checkoutErrors.city ? '1px solid #DC2626' : '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                                            />
                                            {checkoutErrors.city && <div style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '600', marginTop: '3px' }}>{checkoutErrors.city}</div>}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                State *
                                            </label>
                                            <input
                                                type="text"
                                                value={billingDetails.state}
                                                onChange={(e) => {
                                                    setBillingDetails(prev => ({ ...prev, state: e.target.value }));
                                                    if (checkoutErrors.state) setCheckoutErrors(prev => ({ ...prev, state: '' }));
                                                }}
                                                placeholder="State"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: checkoutErrors.state ? '1px solid #DC2626' : '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                                            />
                                            {checkoutErrors.state && <div style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '600', marginTop: '3px' }}>{checkoutErrors.state}</div>}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                Pincode *
                                            </label>
                                            <input
                                                type="text"
                                                maxLength={6}
                                                value={billingDetails.pincode}
                                                onChange={(e) => {
                                                    setBillingDetails(prev => ({ ...prev, pincode: e.target.value.replace(/\D/g, '') }));
                                                    if (checkoutErrors.pincode) setCheckoutErrors(prev => ({ ...prev, pincode: '' }));
                                                }}
                                                placeholder="6-digit pincode"
                                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: checkoutErrors.pincode ? '1px solid #DC2626' : '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }}
                                            />
                                            {checkoutErrors.pincode && <div style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '600', marginTop: '3px' }}>{checkoutErrors.pincode}</div>}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Sticky Order Summary & Confirm Order */}
                            <div style={{
                                background: '#FFFFFF',
                                borderRadius: '24px',
                                padding: '1.5rem',
                                border: '1px solid #CBD5E1',
                                boxShadow: '0 12px 30px rgba(15, 23, 42, 0.08)',
                                position: 'sticky',
                                top: '12px',
                                alignSelf: 'start',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '1rem'
                            }}>
                                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900', color: '#064E3B' }}>Order Summary</h3>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.86rem' }}>
                                    {prorationPreview?.isProratedUpgrade ? (
                                        <>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600' }}>
                                                <span>{cartPlan.name} ({prorationPreview.remainingDays} days)</span>
                                                <span>{formatCurrency(prorationPreview.newPlanRemainingAmount)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669', fontWeight: '700' }}>
                                                <span>Less: Unused {prorationPreview.oldPlanName}</span>
                                                <span>-{formatCurrency(prorationPreview.oldPlanRemainingCredit)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0F172A', fontWeight: '750' }}>
                                                <span>Prorated Plan Charge</span>
                                                <span>{formatCurrency(effectivePlanCharge)}</span>
                                            </div>
                                            {CLIKS_OPTIONAL_ADDONS.filter(a => (addonCart[a.id] || 0) > 0).map(a => (
                                                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600', fontSize: '0.82rem' }}>
                                                    <span>{a.name} × {addonCart[a.id]}</span>
                                                    <span>{formatCurrency(getAddonUnitPrice(a) * addonCart[a.id])}</span>
                                                </div>
                                            ))}
                                        </>
                                    ) : isFyActive ? (
                                        <>
                                            <div style={{ fontSize: '0.74rem', fontWeight: '800', color: '#065F46', background: '#D1FAE5', padding: '5px 10px', borderRadius: '8px' }}>
                                                FY-Aligned Cycle • Valid until {new Date(effectiveFyData.newExpiryDate).toLocaleDateString()} ({effectiveFyData.totalCycleDays} days)
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '650' }}>
                                                <span>1. Plan ({cartPlan.name})</span>
                                                <span>{formatCurrency(planBase)}</span>
                                            </div>
                                            {CLIKS_OPTIONAL_ADDONS.filter(a => (addonCart[a.id] || 0) > 0).map(a => (
                                                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600', fontSize: '0.82rem' }}>
                                                    <span>2. {a.name} × {addonCart[a.id]}</span>
                                                    <span>{formatCurrency(getAddonUnitPrice(a) * addonCart[a.id])}</span>
                                                </div>
                                            ))}
                                            {addonsSubtotal > 0 && (
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0F172A', fontWeight: '750', paddingTop: '0.3rem', borderTop: '1px dotted #CBD5E1' }}>
                                                    <span>Combined Annual (Model + Add-ons)</span>
                                                    <span>{formatCurrency(combinedAnnual)}</span>
                                                </div>
                                            )}
                                            {effectiveFyData.stubDays > 0 && (
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600' }}>
                                                    <span>Extra Days until April 1 ({effectiveFyData.stubDays} days)</span>
                                                    <span>{formatCurrency(effectiveFyData.stubAmount)}</span>
                                                </div>
                                            )}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600' }}>
                                                <span>Full Financial Year (Apr 1 – Apr 1)</span>
                                                <span>{formatCurrency(effectiveFyData.fullYearAmount)}</span>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '650' }}>
                                                <span>Plan ({cartPlan.name})</span>
                                                <span>{formatCurrency(planBase)}</span>
                                            </div>
                                            {CLIKS_OPTIONAL_ADDONS.filter(a => (addonCart[a.id] || 0) > 0).map(a => (
                                                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '600', fontSize: '0.82rem' }}>
                                                    <span>{a.name} × {addonCart[a.id]}</span>
                                                    <span>{formatCurrency(getAddonUnitPrice(a) * addonCart[a.id])}</span>
                                                </div>
                                            ))}
                                        </>
                                    )}

                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontWeight: '750', paddingTop: '0.6rem', borderTop: '1px dashed #CBD5E1' }}>
                                        <span>Subtotal (Excl. GST)</span>
                                        <span>{formatCurrency(subtotalExclGst)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#B45309', fontWeight: '700' }}>
                                        <span>GST (18%)</span>
                                        <span>+{formatCurrency(gstAmount)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#064E3B', fontWeight: '900', fontSize: '1.15rem', paddingTop: '0.75rem', borderTop: '1.5px solid #CBD5E1' }}>
                                        <span>Total Payable</span>
                                        <span>{formatCurrency(totalWithGst)}</span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={executeGatewayPayment}
                                    style={{
                                        width: '100%',
                                        padding: '0.9rem 1.25rem',
                                        borderRadius: '14px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                        color: '#FFFFFF',
                                        fontWeight: '850',
                                        fontSize: '0.95rem',
                                        cursor: isProcessing ? 'not-allowed' : 'pointer',
                                        opacity: isProcessing ? 0.7 : 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        boxShadow: '0 8px 20px rgba(5, 150, 105, 0.28)'
                                    }}
                                >
                                    <span>{isProcessing ? 'Opening Payment Gateway...' : `Confirm Order & Pay ${formatCurrency(totalWithGst)}`}</span>
                                    <ArrowRight size={17} />
                                </button>
                                <div style={{ fontSize: '0.73rem', color: '#64748B', textAlign: 'center', fontWeight: '500' }}>
                                    Secure payment powered by Cashfree • Instant activation
                                </div>
                            </div>
                        </div>
                        </div>
                    </div>
                );
            })() : (
                <>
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
                
                {/* Billing Badge + Compact Active Plan Pill + Back to Dashboard */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '0.55rem 0.95rem',
                            borderRadius: '12px',
                            border: '1px solid #CBD5E1',
                            background: '#FFFFFF',
                            color: '#0F172A',
                            fontSize: '0.82rem',
                            fontWeight: '750',
                            cursor: 'pointer'
                        }}
                    >
                        <ArrowLeft size={15} /> Back to Dashboard
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1rem', borderRadius: '14px', background: renewal.gradient, color: 'white', boxShadow: `0 6px 14px -4px ${renewal.color}40` }}>
                        <Sparkles size={14} />
                        <span style={{ fontSize: '0.72rem', fontWeight: '700', opacity: 0.9, textTransform: 'uppercase' }}>Active:</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: '900' }}>{selectedTier}</span>
                        {selectedTier !== 'Free Plan' && (
                            <span style={{ background: 'rgba(255,255,255,0.2)', fontSize: '0.72rem', fontWeight: '800', padding: '0.15rem 0.5rem', borderRadius: '8px' }}>
                                {planDaysRemaining || 0}d left
                            </span>
                        )}
                    </div>
                    <div className="sub-billing-cycle-badge" style={{ display: 'flex', padding: '0.6rem 1.25rem', borderRadius: '14px', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="sub-billing-cycle-label" style={{ fontWeight: '800', fontSize: '0.85rem' }}>Annual Billing Cycle</span>
                        <span style={{ background: '#1B6B3A', color: 'white', fontSize: '0.65rem', padding: '0.15rem 0.4rem', borderRadius: '6px', fontWeight: '800' }}>ACTIVE</span>
                    </div>
                </div>
            </div>

            {/* Scrollable Main Content Wrapper */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '2rem' }}>

            {/* Custom Modern Tabs */}
            {/* Only Books (Business) subscription is active; Fin-Pro & PLD subscriptions are hidden */}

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

            {/* Trial Period Option & Status Card (Only shown for Trial or Free accounts, hidden on paid tiers like Elite) */}
            {activeCategory === 'business' && (() => {
                const isOnTrial = selectedTier === 'Trial Plan';
                const isOnFree = selectedTier === 'Free Plan';
                if (!isOnTrial && !isOnFree) return null;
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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <h3 className="sub-section-title" style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Choose the Right Plan for Your Business</h3>
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.35rem 0.85rem',
                    borderRadius: '999px',
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    fontSize: '0.78rem',
                    fontWeight: '750',
                    whiteSpace: 'nowrap'
                }}>
                    All prices are exclusive of 18% GST
                </span>
            </div>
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
                            currentCategoryKey === 'business'
                                ? (selectedTier === 'Trial Plan' || String(user?.tier || '').toLowerCase().includes('trial')
                                    ? 'Trial Plan'
                                    : (user?.active_subscriptions?.business?.plan || user?.tier || 'Free Plan'))
                                :
                            currentCategoryKey === 'ca' ? (user?.active_subscriptions?.fin_pro?.plan || user?.finpro_plan || null) :
                            currentCategoryKey === 'betaclub_investor' ? (user?.active_subscriptions?.investor?.plan || user?.investor_plan || (localStorage.getItem('cliks_investor_active') === 'true' ? 'Basic Investor' : null)) :
                            currentCategoryKey === 'betaclub_product' ? (user?.active_subscriptions?.poster?.plan || user?.poster_plan || (localStorage.getItem('cliks_poster_active') === 'true' ? 'Monthly Innovator' : null)) : null;

                        const isOnTrialOrFree = !activeModulePlan || /trial|free/i.test(String(activeModulePlan));
                        const isActive = !isOnTrialOrFree && (tier.name === activeModulePlan || (tier.name === selectedTier && currentCategoryKey === 'business'));
                        const currentRank = isOnTrialOrFree ? 0 : getTierRank(activeModulePlan);
                        const cardRank = getTierRank(tier.name);
                        const isDowngradeBlocked = !isOnTrialOrFree && !isActive && currentRank > 0 && cardRank > 0 && cardRank < currentRank;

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

                        const cardBorder = isDowngradeBlocked
                            ? '1px solid #CBD5E1'
                            : isActive
                                ? '1.5px solid #166534'
                                : (theme.isRecommended || theme.isElite)
                                    ? `1.5px solid ${theme.border}`
                                    : `1px solid ${theme.border}`;

                        return (
                            <div
                                key={idx}
                                className={`plan-card ${isActive ? 'is-active' : ''}`}
                                onClick={() => {
                                    if (isDowngradeBlocked) return;
                                    if (currentCategoryKey !== 'ca') setSelectedTier(tier.name);
                                }}
                                style={{
                                    background: isDowngradeBlocked ? '#F1F5F9' : '#FFFFFF',
                                    borderRadius: '18px',
                                    border: cardBorder,
                                    padding: '1.25rem 1.25rem 1.5rem',
                                    position: 'relative',
                                    cursor: isDowngradeBlocked ? 'not-allowed' : 'pointer',
                                    filter: isDowngradeBlocked ? 'grayscale(100%)' : 'none',
                                    opacity: isDowngradeBlocked ? 0.72 : 1,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    boxShadow: isActive
                                        ? '0 10px 24px -6px rgba(22, 101, 52, 0.14)'
                                        : (!isDowngradeBlocked && theme.isRecommended)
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

                                {/* Row 3: Title & Description */}
                                <h4 className="plan-title" style={{ fontSize: '1.15rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.35rem 0' }}>
                                    {tier.name.replace(/\s*Plan$/i, '')}
                                </h4>
                                <p className="plan-desc" style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '500', lineHeight: 1.45, margin: '0 0 0.9rem 0', minHeight: '36px' }}>
                                    {tier.desc}
                                </p>

                                {/* Row 4: Offer Pill */}
                                {/* <div style={{ marginBottom: '0.9rem' }}>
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
                                </div> */}

                                {/* Row 5: Price Box */}
                                <div style={{
                                    background: '#F8FAFC',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '14px',
                                    padding: '0.9rem 1rem',
                                    marginBottom: '0.95rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    textAlign: 'center'
                                }}>
                                    {originalPrice != null && (
                                        <div style={{ fontSize: '0.82rem', fontWeight: '600', color: '#94A3B8', textDecoration: 'line-through', marginBottom: '0.2rem', textAlign: 'center' }}>
                                            {formatCurrency(originalPrice)}/mo
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '0.3rem' }}>
                                        <span className="plan-price" style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0F172A', lineHeight: 1.1 }}>
                                            {formatCurrency(monthlyEquiv)}
                                        </span>
                                        <span className="plan-period" style={{ fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                                            / mo
                                        </span>
                                    </div>
                                    {isAnnual ? (
                                        <div style={{ fontSize: '0.77rem', fontWeight: '600', color: '#475569', marginTop: '0.35rem', textAlign: 'center' }}>
                                            Billed annually at {formatCurrency(price)} / yr
                                        </div>
                                    ) : (
                                        <div style={{ fontSize: '0.75rem', fontWeight: '600', color: '#64748B', marginTop: '0.35rem', textAlign: 'center' }}>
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
                                ) : isDowngradeBlocked ? (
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
                                            border: '1px solid #CBD5E1',
                                            background: '#CBD5E1',
                                            color: '#475569',
                                            fontWeight: '750',
                                            fontSize: '0.84rem',
                                            cursor: 'not-allowed',
                                            marginBottom: '1.25rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        Included in Current Plan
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: '1 1 320px', minWidth: 0 }}>
                            <div className="cmp-header-icon-wrap" style={{ width: '42px', height: '42px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <ShieldCheck size={24} />
                            </div>
                            <div style={{ minWidth: 0 }}>
                                <h3 className="cmp-title" style={{ fontSize: '1.45rem', fontWeight: '900', margin: 0, letterSpacing: '-0.01em' }}>
                                    Full Subscription Features
                                </h3>
                                <p className="cmp-desc" style={{ fontSize: '0.86rem', margin: '0.2rem 0 0 0', fontWeight: '500' }}>
                                    Comprehensive breakdown across 9 categories (94+ platform features) based on the official Cliks Business Feature Allocation Document.
                                </p>
                            </div>
                        </div>

                        {/* Search & Global Accordion Controls */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', flexShrink: 0, marginLeft: 'auto' }}>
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

                                        {(() => {
                                            const activeBusinessPlan = (selectedTier === 'Trial Plan' || String(user?.tier || '').toLowerCase().includes('trial'))
                                                ? 'Trial Plan'
                                                : (user?.active_subscriptions?.business?.plan || user?.tier || selectedTier || 'Free Plan');
                                            const isTrialOrFree = !activeBusinessPlan || /trial|free/i.test(String(activeBusinessPlan));
                                            const currentBusinessRank = isTrialOrFree ? 0 : getTierRank(activeBusinessPlan);

                                            const renderMatrixAction = (tierObj, btnColor, btnLabel) => {
                                                if (!tierObj) return null;
                                                const isCurrent = !isTrialOrFree && (tierObj.name === activeBusinessPlan || tierObj.name === selectedTier);
                                                const isBlocked = !isTrialOrFree && !isCurrent && currentBusinessRank > 0 && getTierRank(tierObj.name) < currentBusinessRank;

                                                if (isCurrent) {
                                                    return (
                                                        <div style={{ background: 'rgba(255, 255, 255, 0.25)', padding: '0.35rem 0.6rem', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                            Current Plan
                                                        </div>
                                                    );
                                                }
                                                if (isBlocked) {
                                                    return (
                                                        <button
                                                            type="button"
                                                            disabled
                                                            style={{
                                                                background: '#CBD5E1',
                                                                color: '#475569',
                                                                border: 'none',
                                                                padding: '0.35rem 0.6rem',
                                                                borderRadius: '8px',
                                                                fontSize: '0.7rem',
                                                                fontWeight: '800',
                                                                cursor: 'not-allowed',
                                                                width: '100%',
                                                                opacity: 0.9
                                                            }}
                                                        >
                                                            Included in Plan
                                                        </button>
                                                    );
                                                }
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpgrade(tierObj)}
                                                        disabled={isProcessing}
                                                        style={{
                                                            background: 'white',
                                                            color: btnColor,
                                                            border: 'none',
                                                            padding: '0.35rem 0.75rem',
                                                            borderRadius: '8px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: '800',
                                                            cursor: isProcessing ? 'not-allowed' : 'pointer',
                                                            width: '100%',
                                                            boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
                                                        }}
                                                    >
                                                        {btnLabel}
                                                    </button>
                                                );
                                            };

                                            return (
                                                <>
                                                    {/* Column 2: Starter Plan */}
                                                    <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#059669', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                                        <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Starter</div>
                                                        <div style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹249<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / mo</span></div>
                                                        <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹2,988 / yr</div>
                                                        {renderMatrixAction(allTiers.business?.[0], '#059669', 'Select Starter')}
                                                    </th>

                                                    {/* Column 3: Micro Plan */}
                                                    <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#16A34A', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                                        <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Micro</div>
                                                        <div style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹583<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / mo</span></div>
                                                        <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹6,996 / yr</div>
                                                        {renderMatrixAction(allTiers.business?.[1], '#16A34A', 'Select Micro')}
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
                                                        <div style={{ fontSize: '1.08rem', fontWeight: '800' }}>₹899<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / mo</span></div>
                                                        <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹10,788 / yr</div>
                                                        {renderMatrixAction(allTiers.business?.[2], '#2563EB', 'Select Standard')}
                                                    </th>

                                                    {/* Column 5: Growth Plan */}
                                                    <th style={{ width: '14%', padding: '1.25rem 0.75rem', background: '#0284C7', color: 'white', verticalAlign: 'top', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                                                        <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Growth</div>
                                                        <div style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹1,499<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / mo</span></div>
                                                        <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹17,988 / yr</div>
                                                        {renderMatrixAction(allTiers.business?.[3], '#0284C7', 'Select Growth')}
                                                    </th>

                                                    {/* Column 6: Elite Suite */}
                                                    <th style={{ width: '15%', padding: '1.25rem 0.75rem', background: '#7C3AED', color: 'white', verticalAlign: 'top', position: 'relative', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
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
                                                            FEATURED
                                                        </div>
                                                        <div style={{ fontSize: '1.15rem', fontWeight: '900', marginBottom: '0.2rem' }}>Elite</div>
                                                        <div style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹2,499<span style={{ fontSize: '0.75rem', fontWeight: '500' }}> / mo</span></div>
                                                        <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: '600', marginBottom: '0.65rem' }}>₹29,988 / yr</div>
                                                        {renderMatrixAction(allTiers.business?.[4], '#7C3AED', 'Select Elite')}
                                                    </th>
                                                </>
                                            );
                                        })()}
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

                                                        {/* Starter */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.starter)}
                                                        </td>

                                                        {/* Micro */}
                                                        <td style={{ padding: '0.85rem 0.75rem' }}>
                                                            {renderCellValue(feat.micro)}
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
                                <th style={{ padding: '1.25rem', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', textAlign: 'right' }}>Bill PDF</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map((inv, idx) => (
                                <tr
                                    key={idx}
                                    onClick={() => handleViewBillPdf(inv)}
                                    title="Click to open PDF Bill"
                                    className={`invoice-row ${idx % 2 === 0 ? 'inv-row-even' : 'inv-row-odd'}`}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <td className="invoice-id" style={{ padding: '1.25rem', fontWeight: '800' }}>{inv.id}</td>
                                    <td className="invoice-date" style={{ padding: '1.25rem', fontSize: '0.85rem', fontWeight: '500' }}>{inv.date}</td>
                                    <td className="invoice-tier" style={{ padding: '1.25rem', fontWeight: '700' }}>{inv.tier}</td>
                                    <td className="invoice-method" style={{ padding: '1.25rem', fontSize: '0.8rem', fontWeight: '600' }}><span className="invoice-method-pill">{inv.method}</span></td>
                                    <td className="invoice-status" style={{ padding: '1.25rem' }}><span className="invoice-status-pill">{inv.status}</span></td>
                                    <td className="invoice-amount" style={{ padding: '1.25rem', textAlign: 'right', fontWeight: '850' }}>{formatCurrency(inv.amount)}</td>
                                    <td style={{ padding: '1.25rem', textAlign: 'right' }}>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleViewBillPdf(inv);
                                            }}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '5px',
                                                padding: '0.4rem 0.75rem',
                                                borderRadius: '8px',
                                                border: '1px solid #A7F3D0',
                                                background: '#ECFDF5',
                                                color: '#047857',
                                                fontSize: '0.75rem',
                                                fontWeight: '800',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <FileText size={14} /> View Bill
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            </div>
                </>
            )}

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
    );
};

export default BusinessSubscription;


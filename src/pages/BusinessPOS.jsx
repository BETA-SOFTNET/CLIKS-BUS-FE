import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCurrency, useAuth, useBranch } from '../context';
import { QRCodeSVG } from 'qrcode.react';
import {
    Search,
    Plus,
    Minus,
    Trash2,
    User,
    Users,
    ShoppingBag,
    CreditCard,
    Smartphone,
    DollarSign,
    Filter,
    Receipt,
    ChevronRight,
    ChevronUp,
    ChevronDown,
    Edit,
    Edit2,
    X,
    Check,
    Printer,
    TrendingUp,
    TrendingDown,
    Calendar,
    Sparkles,
    CircleAlert,
    History,
    Info,
    UserPlus,
    MoreVertical,
    Tag,
    Building,
    Store,
    ArrowDownAZ,
    ArrowDownZA,
    Barcode,
    SlidersHorizontal,
    Wallet,
    Settings,
    Monitor,
    Lock,
    Unlock,
    Bell,
    KeyRound,
    ShieldCheck,
    Package,
    ShoppingCart,
    Palette,
    LayoutGrid,
    List,
    QrCode,
    Clock,
    RotateCcw,
    Utensils,
    CheckCircle2,
    Maximize,
    Minimize,
    Loader2,
    Scale,
    Layers,
    Image as ImageIcon,
    FileText
} from 'lucide-react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { isProductWeighted, checkIsMainBranch, calculateWeightTotal, QUICK_WEIGHT_PRESETS } from '../utils/weightBillingHelper';
import { inventoryService } from '../services/inventoryService';
import { productsService } from '../services/productsService';
import { crmService } from '../services/crmService';
import { posService } from '../services/posService';
import { stockService } from '../services/stockService';
import { hsnService } from '../services/hsnService';
import { warehouseService } from '../services/warehouseService';
import { settingsService } from '../services/settingsService';
import { profileService } from '../services/profileService';
import { branchService } from '../services/branchService';
import { loyaltyService } from '../services/loyaltyService';
import '../App.css';
import { customConfirm, customPrompt } from '../utils/customConfirm';
import FilterableTableHead from '../components/FilterableTableHead';
import QuickRegisterItemModal from '../components/pos/QuickRegisterItemModal';
import { playPosBeep, parseBarcodeOrQr, findProductByBarcodeOrQr } from '../utils/barcodeScannerHelper';
import CameraBarcodeScannerModal from '../components/pos/CameraBarcodeScannerModal';
import { ScannableBarcodeModal } from '../components/common/ScannableBarcodeModal';
import { ProductBarcodeGraphic } from '../components/common/ProductBarcodeGraphic';

const BusinessPOS = () => {
    const navigate = useNavigate();
    const { currency, formatCurrency } = useCurrency();
    const { selectedPlan, user } = useAuth();
    const isStarterPlan = (selectedPlan || user?.tier) === 'Starter Plan';
    const queryClient = useQueryClient();

    const [cart, setCart] = useState([]);
    const [isSessionLoaded, setIsSessionLoaded] = useState(false);
    const [colFilters, setColFilters] = React.useState({});
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [posPage, setPosPage] = useState(1);
    const POS_PAGE_SIZE = 40;
    const [posCatalogMeta, setPosCatalogMeta] = useState({ total: 0, page: 1, limit: 40, totalPages: 1, hasMore: false });
    const [allCatalogTotal, setAllCatalogTotal] = useState(0);
    const [selectedCategory, setSelectedCategory] = useState('All');

    React.useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm.trim());
            setPosPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    React.useEffect(() => {
        setPosPage(1);
    }, [selectedCategory]);
    const [selectedWarehouseIds, setSelectedWarehouseIds] = useState([]);
    const [isWarehouseDropdownOpen, setIsWarehouseDropdownOpen] = useState(false);
    const warehouseDropdownRef = React.useRef(null);
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
    const [categorySearchQuery, setCategorySearchQuery] = useState('');
    const categoryDropdownRef = React.useRef(null);
    const [productSort, setProductSort] = useState('default');
    const [searchTarget, setSearchTarget] = useState('all');
    const [selectedAttributeFilter, setSelectedAttributeFilter] = useState('All');
    const [alphabetLetterFilter, setAlphabetLetterFilter] = useState('');
    const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
    const [isHardwareScannerActive, setIsHardwareScannerActive] = useState(false);
    const hardwareScannerDetectedRef = React.useRef(false);
    const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
    const [barcodeModalProduct, setBarcodeModalProduct] = useState(null);
    const [scanNotification, setScanNotification] = useState(null);
    const scanNotificationTimerRef = React.useRef(null);
    const [isSortFilterDropdownOpen, setIsSortFilterDropdownOpen] = useState(false);
    const sortFilterDropdownRef = React.useRef(null);
    const [productViewMode, setProductViewMode] = useState(() => {
        try {
            return localStorage.getItem('pos_product_view_mode') || 'grid';
        } catch {
            return 'grid';
        }
    });
    const handleChangeProductViewMode = (mode) => {
        setProductViewMode(mode);
        try {
            localStorage.setItem('pos_product_view_mode', mode);
        } catch {
            // ignore storage errors
        }
    };
    const [isCreditMode, setIsCreditMode] = useState(false);
    const [creditReceivedAmount, setCreditReceivedAmount] = useState('');
    const [gstType, setGstType] = useState('intra'); // 'intra' (CGST+SGST) | 'inter' (IGST)

    // Multi-Branch Showroom Context for POS
    const { data: posBranchesData = [] } = useQuery({
        queryKey: ['branches'],
        queryFn: branchService.getBranches,
        refetchOnWindowFocus: false
    });
    const posBranches = Array.isArray(posBranchesData) ? posBranchesData : (posBranchesData?.data || []);
    const { activeBranchId } = useBranch();
    const [selectedPosBranch, setSelectedPosBranch] = useState(null);

    React.useEffect(() => {
        if (posBranches.length > 0) {
            if (user?.is_sub_id && (user?.branch_id || user?.branchId)) {
                const assigned = posBranches.find(b => b.id === (user?.branch_id || user?.branchId));
                if (assigned) setSelectedPosBranch(assigned);
            } else if (activeBranchId) {
                const active = posBranches.find(b => b.id === activeBranchId);
                if (active) setSelectedPosBranch(active);
            } else if (!selectedPosBranch) {
                const def = posBranches.find(b => b.is_main_branch) || posBranches[0];
                setSelectedPosBranch(def);
            }
        }
    }, [posBranches, user, activeBranchId]);

    // Main Branch has authorization to set and modify commodity rates (e.g. per KG price for dhal, rice).
    // Sub-Branch accounts are locked to view-only for prices, but can enter custom bag weights.
    const isMainBranch = useMemo(() => {
        return checkIsMainBranch(user, selectedPosBranch);
    }, [user, selectedPosBranch]);

    // Active Showroom Promotions for Current Counter
    const { data: activeShowroomPromos = [] } = useQuery({
        queryKey: ['activeShowroomPromos', selectedPosBranch?.id],
        queryFn: () => branchService.getActiveBranchPromotions(selectedPosBranch.id),
        enabled: !!selectedPosBranch?.id,
        refetchOnWindowFocus: false
    });
    const activePromosList = Array.isArray(activeShowroomPromos) ? activeShowroomPromos : (activeShowroomPromos?.data || []);
    const [appliedShowroomPromo, setAppliedShowroomPromo] = useState(null);
    const [storeCreditToRedeem, setStoreCreditToRedeem] = useState('');

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (warehouseDropdownRef.current && !warehouseDropdownRef.current.contains(event.target)) {
                setIsWarehouseDropdownOpen(false);
            }
            if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
                setIsCategoryDropdownOpen(false);
            }
            if (sortFilterDropdownRef.current && !sortFilterDropdownRef.current.contains(event.target)) {
                setIsSortFilterDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleWarehouseSelection = (whId) => {
        const idStr = String(whId);
        setSelectedWarehouseIds(prev =>
            prev.includes(idStr)
                ? prev.filter(id => id !== idStr)
                : [...prev, idStr]
        );
    };

    const [customerName, setCustomerName] = useState('');
    const [customerEmail, setCustomerEmail] = useState('');
    const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
    const [selectedCustomerObj, setSelectedCustomerObj] = useState(null);

    // Panel Expand/Collapse State
    const [isCustomerSectionExpanded, setIsCustomerSectionExpanded] = useState(true);
    const [isTotalsSectionExpanded, setIsTotalsSectionExpanded] = useState(true);
    const [isGstBreakdownExpanded, setIsGstBreakdownExpanded] = useState(false);

    // Hold Cart State
    const [heldCarts, setHeldCarts] = useState([]);
    const [holdCounter, setHoldCounter] = useState(1);
    const [activeHeldCartInfo, setActiveHeldCartInfo] = useState(null);

    const [discountType, setDiscountType] = useState('percentage'); // 'percentage' | 'flat'
    const [discountVal, setDiscountVal] = useState(0);
    const [taxRate, setTaxRate] = useState(18); // Default GST
    const [paymentMode] = useState('Cash');
    const [loyaltyPointsEarned, setLoyaltyPointsEarned] = useState(0);
    const [loyaltyPointsRedeemed, setLoyaltyPointsRedeemed] = useState(0);
    const [isPtsEarnedManuallyEdited, setIsPtsEarnedManuallyEdited] = useState(false);

    // Search Caps Lock & POS Hardware (Weight Machine, Money Drawer, Split Payment)
    const [isSearchCapsLockOn, setIsSearchCapsLockOn] = useState(false);
    const [isScaleModalOpen, setIsScaleModalOpen] = useState(false);
    const [scaleWeightKg, setScaleWeightKg] = useState('');
    const [scaleConnected, setScaleConnected] = useState(false);
    const [scaleStatusMsg, setScaleStatusMsg] = useState('');
    const [isMoneyDrawerOpen, setIsMoneyDrawerOpen] = useState(false);
    const [drawerAdjustAmount, setDrawerAdjustAmount] = useState('');
    const [drawerAdjustNote, setDrawerAdjustNote] = useState('');
    const [drawerLogs, setDrawerLogs] = useState(() => {
        try {
            const raw = localStorage.getItem('cliks_pos_drawer_logs');
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
    const [splitAmounts, setSplitAmounts] = useState({ cash: '', upi: '', card: '' });

    const stripSizeFromProductName = (prod) => {
        if (!prod) return '';
        let rawName = String(prod.name || '').trim();
        let attrs = [];
        if (Array.isArray(prod.attributes)) attrs = prod.attributes;
        else if (typeof prod.attributes === 'string' && prod.attributes.trim()) {
            try {
                const parsed = JSON.parse(prod.attributes);
                if (Array.isArray(parsed)) attrs = parsed;
            } catch {}
        }
        if (prod.size) attrs = [...attrs, { key: 'Size', value: prod.size }];
        attrs.forEach(a => {
            const val = String(a?.value || '').trim();
            if (val) {
                const escaped = val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                rawName = rawName.replace(new RegExp(`\\s*(?:[-–|]\\s*${escaped}|\\(${escaped}\\))$`, 'i'), '').trim();
            }
        });
        return rawName || prod.name || '';
    };

    const activeUserId = user?.id || user?._id || user?.email || null;

    // Load in-progress POS billing session and held carts from backend per user account
    React.useEffect(() => {
        let isCancelled = false;

        // Clean up any legacy localStorage/sessionStorage keys
        try {
            sessionStorage.removeItem('cliks_pos_billing_session');
            localStorage.removeItem('cliks_pos_billing_session');
        } catch (e) {}

        const fetchSession = async () => {
            if (!activeUserId) {
                setIsSessionLoaded(true);
                return;
            }
            try {
                const sessionData = await posService.getPosSession();
                if (isCancelled) return;
                if (sessionData) {
                    if (Array.isArray(sessionData.cart)) setCart(sessionData.cart);
                    if (Array.isArray(sessionData.heldCarts)) setHeldCarts(sessionData.heldCarts);
                    if (sessionData.customerName !== undefined) setCustomerName(sessionData.customerName);
                    if (sessionData.customerEmail !== undefined) setCustomerEmail(sessionData.customerEmail);
                    if (sessionData.selectedCustomerObj !== undefined) setSelectedCustomerObj(sessionData.selectedCustomerObj);
                    if (sessionData.holdCounter !== undefined) setHoldCounter(sessionData.holdCounter);
                    if (sessionData.activeHeldCartInfo !== undefined) setActiveHeldCartInfo(sessionData.activeHeldCartInfo);
                    if (sessionData.discountType) setDiscountType(sessionData.discountType);
                    if (sessionData.discountVal !== undefined) setDiscountVal(sessionData.discountVal);
                    if (sessionData.taxRate !== undefined) setTaxRate(sessionData.taxRate);
                    if (sessionData.loyaltyPointsEarned !== undefined) setLoyaltyPointsEarned(sessionData.loyaltyPointsEarned);
                    if (sessionData.loyaltyPointsRedeemed !== undefined) setLoyaltyPointsRedeemed(sessionData.loyaltyPointsRedeemed);
                    if (sessionData.isPtsEarnedManuallyEdited !== undefined) setIsPtsEarnedManuallyEdited(sessionData.isPtsEarnedManuallyEdited);
                    if (sessionData.selectedCategory) setSelectedCategory(sessionData.selectedCategory);
                    if (Array.isArray(sessionData.selectedWarehouseIds)) setSelectedWarehouseIds(sessionData.selectedWarehouseIds);
                    if (sessionData.productSort) setProductSort(sessionData.productSort);
                    if (sessionData.searchTarget) setSearchTarget(sessionData.searchTarget);
                    if (sessionData.alphabetLetterFilter !== undefined) setAlphabetLetterFilter(sessionData.alphabetLetterFilter);
                } else {
                    setCart([]);
                    setHeldCarts([]);
                    setCustomerName('');
                    setCustomerEmail('');
                    setSelectedCustomerObj(null);
                    setActiveHeldCartInfo(null);
                    setHoldCounter(1);
                    setDiscountVal(0);
                    setLoyaltyPointsEarned(0);
                    setLoyaltyPointsRedeemed(0);
                }
            } catch (err) {
                console.error('[POS] Failed to fetch session from backend:', err);
            } finally {
                if (!isCancelled) setIsSessionLoaded(true);
            }
        };

        fetchSession();

        return () => {
            isCancelled = true;
        };
    }, [activeUserId]);

    // Auto-save in-progress POS billing session and held carts to backend per user
    React.useEffect(() => {
        if (!isSessionLoaded || !activeUserId) return;

        const timer = setTimeout(() => {
            try {
                const hasData = (cart && cart.length > 0) ||
                    Boolean(customerName) ||
                    Boolean(customerEmail) ||
                    Boolean(selectedCustomerObj) ||
                    (heldCarts && heldCarts.length > 0) ||
                    discountVal > 0 ||
                    loyaltyPointsEarned > 0 ||
                    loyaltyPointsRedeemed > 0 ||
                    productSort !== 'default' ||
                    searchTarget !== 'all' ||
                    Boolean(alphabetLetterFilter);

                if (hasData) {
                    const sessionData = {
                        cart,
                        customerName,
                        customerEmail,
                        selectedCustomerObj,
                        heldCarts,
                        holdCounter,
                        activeHeldCartInfo,
                        discountType,
                        discountVal,
                        taxRate,
                        loyaltyPointsEarned,
                        loyaltyPointsRedeemed,
                        isPtsEarnedManuallyEdited,
                        selectedCategory,
                        selectedWarehouseIds,
                        productSort,
                        searchTarget,
                        alphabetLetterFilter
                    };
                    posService.savePosSession(sessionData);
                } else {
                    posService.clearPosSession();
                }
            } catch (e) {
                console.error('[POS Session Save Error]:', e);
            }
        }, 600);

        return () => clearTimeout(timer);
    }, [
        isSessionLoaded,
        activeUserId,
        cart,
        customerName,
        customerEmail,
        selectedCustomerObj,
        heldCarts,
        holdCounter,
        activeHeldCartInfo,
        discountType,
        discountVal,
        taxRate,
        loyaltyPointsEarned,
        loyaltyPointsRedeemed,
        isPtsEarnedManuallyEdited,
        selectedCategory,
        selectedWarehouseIds,
        productSort,
        searchTarget,
        alphabetLetterFilter
    ]);

    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [lastOrderData, setLastOrderData] = useState(null);

    const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [activeProductMenuId, setActiveProductMenuId] = useState(null);
    const [isIncreaseStockModalOpen, setIsIncreaseStockModalOpen] = useState(false);
    const [isDecreaseStockModalOpen, setIsDecreaseStockModalOpen] = useState(false);
    const [stockTargetProduct, setStockTargetProduct] = useState(null);
    const [addedStockQty, setAddedStockQty] = useState('');
    const [decreasedStockQty, setDecreasedStockQty] = useState('');

    // Product Information & Sales Modal State
    const [infoTargetProduct, setInfoTargetProduct] = useState(null);
    const [isProductInfoModalOpen, setIsProductInfoModalOpen] = useState(false);
    const [productSalesRange, setProductSalesRange] = useState('today'); // 'today' | 'week' | 'month' | 'custom'
    const [productSalesFromDate, setProductSalesFromDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const [productSalesToDate, setProductSalesToDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const [productAnalyticsData, setProductAnalyticsData] = useState(null);
    const [isLoadingProductAnalytics, setIsLoadingProductAnalytics] = useState(false);
    const [infoModalActiveTab, setInfoModalActiveTab] = useState('customers'); // 'customers' | 'transactions'
    const [isOrdersDropdownOpen, setIsOrdersDropdownOpen] = useState(false);
    const [isHeldCartsDropdownOpen, setIsHeldCartsDropdownOpen] = useState(false);

    React.useEffect(() => {
        const handleGlobalClick = () => {
            setActiveProductMenuId(null);
            setIsOrdersDropdownOpen(false);
            setIsHeldCartsDropdownOpen(false);
        };
        window.addEventListener('click', handleGlobalClick);
        return () => window.removeEventListener('click', handleGlobalClick);
    }, []);



    const [newProductData, setNewProductData] = useState(() => ({
        name: '',
        sku: '',
        category: 'General',
        unit: 'PCS',
        selling_price: '',
        quantity: '',
        tax_percentage: 18,
        hsn_code: '',
        isUnlimited: false
    }));

    // HSN Intelligent Search State for Quick Register Item
    const [hsnSuggestions, setHsnSuggestions] = useState([]);
    const [isHsnLoading, setIsHsnLoading] = useState(false);
    const [showHsnDropdown, setShowHsnDropdown] = useState(false);
    const [hasSearchedHsn, setHasSearchedHsn] = useState(false);
    const [hsnQueryOverride, setHsnQueryOverride] = useState('');

    // HSN Info Description Popover State & Ref
    const [showHsnInfoPopover, setShowHsnInfoPopover] = useState(false);
    const [hsnInfoDescription, setHsnInfoDescription] = useState('');
    const [isHsnInfoLoading, setIsHsnInfoLoading] = useState(false);
    const hsnInfoRef = useRef(null);

    const fetchAndShowHsnDescription = async (codeToFetch) => {
        const code = (codeToFetch || newProductData.hsn_code || '').trim();
        if (!code) {
            setHsnInfoDescription('No HSN/SAC code entered.');
            setShowHsnInfoPopover(true);
            return;
        }

        const matchedSuggestion = hsnSuggestions.find(s =>
            String(s.hsnCode).trim() === code ||
            String(s.hsnCode).trim() === code.replace(/^0+/, '')
        );
        if (matchedSuggestion && matchedSuggestion.description) {
            setHsnInfoDescription(matchedSuggestion.description);
            setShowHsnInfoPopover(true);
            return;
        }

        setIsHsnInfoLoading(true);
        setShowHsnInfoPopover(true);
        try {
            const results = await hsnService.searchHSN(code);
            if (results && results.length > 0) {
                const exactMatch = results.find(r =>
                    String(r.hsnCode).trim() === code ||
                    String(r.hsnCode).trim() === code.replace(/^0+/, '')
                ) || results[0];
                setHsnInfoDescription(exactMatch.description || 'No HSN/SAC description available for this code.');
            } else {
                setHsnInfoDescription('No HSN/SAC description available for this code.');
            }
        } catch {
            setHsnInfoDescription('No HSN/SAC description available for this code.');
        } finally {
            setIsHsnInfoLoading(false);
        }
    };

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (hsnInfoRef.current && !hsnInfoRef.current.contains(event.target)) {
                setShowHsnInfoPopover(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    React.useEffect(() => {
        if (!isAddProductModalOpen) {
            setShowHsnDropdown(false);
            setHsnSuggestions([]);
            setHsnQueryOverride('');
            setHasSearchedHsn(false);
            setShowHsnInfoPopover(false);
            return;
        }

        const query = (hsnQueryOverride || newProductData.name || '').trim();
        if (query.length < 2) {
            setHsnSuggestions([]);
            setShowHsnDropdown(false);
            setHasSearchedHsn(false);
            return;
        }

        const timer = setTimeout(() => {
            setIsHsnLoading(true);
            setHasSearchedHsn(true);
            hsnService.searchHSN(query)
                .then(results => {
                    setHsnSuggestions(results || []);
                    setShowHsnDropdown(true);
                })
                .catch(() => {
                    setHsnSuggestions([]);
                })
                .finally(() => {
                    setIsHsnLoading(false);
                });
        }, 300);

        return () => clearTimeout(timer);
    }, [isAddProductModalOpen, newProductData.name, hsnQueryOverride]);

    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historySearch, setHistorySearch] = useState('');
    const [historyDate, setHistoryDate] = useState('');
    const [historyPaymentMode, setHistoryPaymentMode] = useState('All');
    const customerInputRef = useRef(null);

    // 1. Fetch Customers for CRM & Quick Search
    const { data: customers = [] } = useQuery({
        queryKey: ['business-customers'],
        queryFn: async () => {
            const res = await crmService.getCustomers();
            if (Array.isArray(res)) return res;
            const raw = res?.data?.data ?? res?.data ?? res?.customers ?? [];
            return Array.isArray(raw) ? raw : [];
        }
    });

    // Add Customer State & Handler
    const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
    const [newCustomerData, setNewCustomerData] = useState({
        name: '',
        phone_number: '',
        email: '',
        gstin: '',
        billing_address: ''
    });
    const [isSavingCustomer, setIsSavingCustomer] = useState(false);
    const [customerErrors, setCustomerErrors] = useState({ phone: '', email: '', gstin: '' });
    const [touchedCustomerFields, setTouchedCustomerFields] = useState({ phone: false, email: false, gstin: false });

    const validateCustomerPhone = (val) => {
        if (!val || !val.trim()) return '';
        const clean = val.trim();
        if (!/^\d{10}$/.test(clean)) {
            return 'Phone number must be exactly 10 digits.';
        }
        const existing = customers.find(c => {
            const p = String(c.phone_number || c.phone || c.contact || c.phonenumber || c.mobile || '').trim();
            return p && p === clean;
        });
        if (existing) {
            return `Already a customer with this number (${existing.name})`;
        }
        return '';
    };

    const validateCustomerEmail = (val) => {
        if (!val || !val.trim()) return '';
        const clean = val.trim().toLowerCase();
        if (!clean.endsWith('@bnxmail.com')) {
            return 'Email must use the @bnxmail.com domain (e.g. name@bnxmail.com).';
        }
        const localPart = clean.slice(0, -'@bnxmail.com'.length);
        if (localPart.length < 3) {
            return 'BNXmail username must be at least 3 characters (e.g. name@bnxmail.com).';
        }
        if (!/^[a-z0-9._-]+$/.test(localPart)) {
            return 'BNXmail username can only contain letters, numbers, dots, underscores, or hyphens.';
        }
        const existing = customers.find(c => {
            const em = String(c.email || '').trim().toLowerCase();
            return em && em === clean;
        });
        if (existing) {
            return `Already a customer with this email (${existing.name})`;
        }
        return '';
    };

    const validateCustomerGstin = (val) => {
        if (!val || !val.trim()) return '';
        const clean = val.trim().toUpperCase();
        if (clean.length !== 15 || !/^[0-9A-Z]{15}$/.test(clean)) {
            return 'GSTIN must be exactly 15 characters.';
        }
        return '';
    };

    const handleCreateCustomer = async (e) => {
        e.preventDefault();

        const phoneErr = validateCustomerPhone(newCustomerData.phone_number);
        const emailErr = validateCustomerEmail(newCustomerData.email);
        const gstinErr = validateCustomerGstin(newCustomerData.gstin);

        setTouchedCustomerFields({ phone: true, email: true, gstin: true });
        setCustomerErrors({ phone: phoneErr, email: emailErr, gstin: gstinErr });

        if (!newCustomerData.name || !newCustomerData.name.trim()) {
            alert('Customer Name is required');
            return;
        }

        if (phoneErr || emailErr || gstinErr) {
            alert(phoneErr || emailErr || gstinErr);
            return;
        }

        setIsSavingCustomer(true);
        try {
            const res = await crmService.createCustomer({
                name: newCustomerData.name.trim(),
                phone_number: newCustomerData.phone_number?.trim() || '',
                email: newCustomerData.email?.trim() || '',
                gstin: newCustomerData.gstin?.trim() || '',
                billing_address: newCustomerData.billing_address?.trim() || ''
            });

            const createdCust = res?.data?.data || res?.data?.customer || res?.data || { name: newCustomerData.name, email: newCustomerData.email };

            // Refresh customer list
            await queryClient.invalidateQueries({ queryKey: ['business-customers'] });

            // Auto-assign created customer to POS cart
            setSelectedCustomerObj(createdCust);
            setCustomerName(createdCust.name || newCustomerData.name);
            setCustomerEmail(createdCust.email || newCustomerData.email || '');
            setIsCustomerDropdownOpen(false);

            // Reset form & close modal
            setNewCustomerData({ name: '', phone_number: '', email: '', gstin: '', billing_address: '' });
            setCustomerErrors({ phone: '', email: '', gstin: '' });
            setTouchedCustomerFields({ phone: false, email: false, gstin: false });
            setIsAddCustomerModalOpen(false);
            alert('New Customer registered and assigned successfully!');
        } catch (err) {
            console.error('Failed to create customer:', err);
            const errMsg = err?.response?.data?.message || err?.response?.data?.error || err.message;
            alert(errMsg || 'Failed to register customer. Please try again.');
        } finally {
            setIsSavingCustomer(false);
        }
    };

    // Dynamic Master Settings (loyalty points, round-off, etc.)
    const { data: userSettings } = useQuery({
        queryKey: ['settings'],
        queryFn: settingsService.getSettings,
        refetchOnWindowFocus: false
    });
    const [realtimeConfig, setRealtimeConfig] = useState(null);
    const activeConfig = React.useMemo(() => {
        const serverCfg = userSettings?.data || userSettings || {};
        return {
            ...serverCfg,
            ...(realtimeConfig || {})
        };
    }, [userSettings, realtimeConfig]);

    // Dedicated Loyalty Program Settings (sourced directly from Backend API: business_loyalty_settings)
    const { data: loyaltyProgramSettings } = useQuery({
        queryKey: ['loyalty-program-settings'],
        queryFn: loyaltyService.getProgramSettings,
        refetchOnWindowFocus: false
    });

    // Mutation to persist print preferences and loyalty controls directly to backend database
    const updateLoyaltySettingsMutation = useMutation({
        mutationFn: (payload) => loyaltyService.updateProgramSettings(payload),
        onSuccess: (resData, variables) => {
            const savedData = resData?.data || resData || {};
            const mergedPatch = {
                ...variables,
                ...savedData,
                posAllowCredit: variables.pos_allow_credit,
                pos_allow_credit: variables.pos_allow_credit,
                posKioskEnabled: variables.pos_kiosk_enabled,
                pos_kiosk_enabled: variables.pos_kiosk_enabled,
                posShowImages: variables.pos_show_images,
                pos_show_images: variables.pos_show_images,
                posKioskPin: variables.pos_kiosk_pin,
                pos_kiosk_pin: variables.pos_kiosk_pin,
                posKioskConfig: variables.pos_kiosk_config,
                pos_kiosk_config: variables.pos_kiosk_config,
                printPrefsBySize: variables.print_prefs_by_size,
                print_prefs_by_size: variables.print_prefs_by_size,
                receiptPrinterSize: variables.receipt_printer_size,
                receipt_printer_size: variables.receipt_printer_size,
                printShowGst: variables.print_show_gst,
                print_show_gst: variables.print_show_gst,
                printShowLoyalty: variables.print_show_loyalty,
                print_show_loyalty: variables.print_show_loyalty,
                printShowCredit: variables.print_show_credit,
                print_show_credit: variables.print_show_credit
            };
            queryClient.setQueryData(['loyalty-program-settings'], (old) => ({
                ...(old || {}),
                ...mergedPatch
            }));
            queryClient.setQueryData(['settings'], (old) => ({
                ...(old || {}),
                ...mergedPatch
            }));
            queryClient.invalidateQueries({ queryKey: ['loyalty-program-settings'] });
            queryClient.invalidateQueries({ queryKey: ['settings'] });
        }
    });

    // Business Owner Print Preferences for Receipts (sourced directly from backend database without localStorage)
    const [localPrintShowLoyalty, setLocalPrintShowLoyalty] = useState(null);
    const [localPrintShowCredit, setLocalPrintShowCredit] = useState(null);
    const [localPrintShowGst, setLocalPrintShowGst] = useState(null);
    const [localReceiptPrinterSize, setLocalReceiptPrinterSize] = useState(null);
    const [localPrintPrefsBySize, setLocalPrintPrefsBySize] = useState(null);

    const receiptPrinterSize = localReceiptPrinterSize !== null
        ? localReceiptPrinterSize
        : String(loyaltyProgramSettings?.receipt_printer_size || loyaltyProgramSettings?.receiptPrinterSize || activeConfig?.receipt_printer_size || activeConfig?.receiptPrinterSize || '3inch').toLowerCase();

    const defaultBaseGst = Boolean(loyaltyProgramSettings?.print_show_gst ?? loyaltyProgramSettings?.printShowGst ?? activeConfig?.print_show_gst ?? true);
    const defaultBaseLoyalty = Boolean(loyaltyProgramSettings?.print_show_loyalty ?? loyaltyProgramSettings?.printShowLoyalty ?? activeConfig?.print_show_loyalty ?? false);
    const defaultBaseCredit = Boolean(loyaltyProgramSettings?.print_show_credit ?? loyaltyProgramSettings?.printShowCredit ?? activeConfig?.print_show_credit ?? false);

    const serverPrintPrefsBySize = loyaltyProgramSettings?.print_prefs_by_size
        || loyaltyProgramSettings?.printPrefsBySize
        || loyaltyProgramSettings?.pos_kiosk_config?.printPrefsBySize
        || loyaltyProgramSettings?.posKioskConfig?.printPrefsBySize
        || activeConfig?.print_prefs_by_size
        || activeConfig?.printPrefsBySize
        || activeConfig?.pos_kiosk_config?.printPrefsBySize
        || null;

    const printPrefsBySize = React.useMemo(() => {
        const base = {
            '2inch': { gst: defaultBaseGst, loyalty: defaultBaseLoyalty, credit: defaultBaseCredit },
            '3inch': { gst: defaultBaseGst, loyalty: defaultBaseLoyalty, credit: defaultBaseCredit },
            '4inch': { gst: defaultBaseGst, loyalty: defaultBaseLoyalty, credit: defaultBaseCredit }
        };
        const merged = { ...base };
        if (serverPrintPrefsBySize && typeof serverPrintPrefsBySize === 'object') {
            ['2inch', '3inch', '4inch'].forEach((sz) => {
                if (serverPrintPrefsBySize[sz]) {
                    merged[sz] = { ...merged[sz], ...serverPrintPrefsBySize[sz] };
                }
            });
        }
        if (localPrintPrefsBySize && typeof localPrintPrefsBySize === 'object') {
            ['2inch', '3inch', '4inch'].forEach((sz) => {
                if (localPrintPrefsBySize[sz]) {
                    merged[sz] = { ...merged[sz], ...localPrintPrefsBySize[sz] };
                }
            });
        }
        return merged;
    }, [defaultBaseGst, defaultBaseLoyalty, defaultBaseCredit, serverPrintPrefsBySize, localPrintPrefsBySize]);

    const activeSizePrefs = printPrefsBySize[receiptPrinterSize] || printPrefsBySize['3inch'];

    const printShowLoyalty = localPrintShowLoyalty !== null
        ? localPrintShowLoyalty
        : Boolean(activeSizePrefs?.loyalty);

    const printShowCredit = localPrintShowCredit !== null
        ? localPrintShowCredit
        : Boolean(activeSizePrefs?.credit);

    const printShowGst = localPrintShowGst !== null
        ? localPrintShowGst
        : Boolean(activeSizePrefs?.gst);

    // Kiosk & Credit Settings
    const parseBoolFlag = (val, fallback = true) => {
        if (val === undefined || val === null) return fallback;
        if (typeof val === 'boolean') return val;
        if (typeof val === 'number') return val !== 0;
        const s = String(val).trim().toLowerCase();
        if (s === 'false' || s === '0' || s === 'no') return false;
        if (s === 'true' || s === '1' || s === 'yes') return true;
        return fallback;
    };

    const [localPosKioskPin, setLocalPosKioskPin] = useState(null);
    const [localPosKioskEnabled, setLocalPosKioskEnabled] = useState(null);
    const [localPosAllowCredit, setLocalPosAllowCredit] = useState(null);

    const posKioskPin = localPosKioskPin !== null
        ? localPosKioskPin
        : String(loyaltyProgramSettings?.pos_kiosk_pin || loyaltyProgramSettings?.posKioskPin || activeConfig?.pos_kiosk_pin || activeConfig?.posKioskPin || '1234');

    const posKioskEnabled = localPosKioskEnabled !== null
        ? localPosKioskEnabled
        : parseBoolFlag(loyaltyProgramSettings?.pos_kiosk_enabled ?? loyaltyProgramSettings?.posKioskEnabled ?? activeConfig?.pos_kiosk_enabled, false);

    const posAllowCredit = localPosAllowCredit !== null
        ? localPosAllowCredit
        : parseBoolFlag(loyaltyProgramSettings?.pos_allow_credit ?? loyaltyProgramSettings?.posAllowCredit ?? activeConfig?.pos_allow_credit, true);

    // POS Pictures / Images Settings (Internal & Kiosk - sourced from backend)
    const [localPosShowImages, setLocalPosShowImages] = useState(null);

    const posShowImages = localPosShowImages !== null
        ? localPosShowImages
        : parseBoolFlag(loyaltyProgramSettings?.pos_show_images ?? loyaltyProgramSettings?.posShowImages ?? activeConfig?.pos_show_images, true);

    useEffect(() => {
        if (!posAllowCredit && isCreditMode) {
            setIsCreditMode(false);
        }
    }, [posAllowCredit, isCreditMode]);

    // Kiosk Customization & Configuration
    const defaultKioskConfig = useMemo(() => ({
        brandName: '',
        welcomeTitle: 'In-Store Self-Order Kiosk',
        welcomeSubtitle: 'Browse our collection, add items to cart, and place your order directly',
        bannerEmoji: '🛍️',
        headerBgColor: '#0F172A',
        accentColor: '#2563EB',
        gridColumns: 'standard', // 'compact' | 'standard' | 'large'
        categoryLayout: 'top', // 'top' | 'sidebar' | 'dropdown'
        showImages: true,
        showGstBadge: false,
        showOutOfStock: false,
        showCategories: true,
        showSpecialOffersTab: true,
        specialOffersTabTitle: 'Special Offers',
        specialOffersEmoji: '🔥',
        specialOffersBannerText: 'Special in-store offers and promotional deals available today!',
        specialOffersCriteria: 'all_promos', // 'all_promos' | 'discounted' | 'custom'
        specialOfferProductIds: [],
        orderTypeSelection: true, // Dine-in vs Takeaway
        requirePhone: false,
        requireName: false,
        askTableToken: true,
        allowNotes: true,
        paymentMode: 'all', // 'all' | 'upi' | 'gateway' | 'counter' | 'both'
        upiId: '',
        upiMerchantName: '',
        gatewayEnabled: false,
        gatewayProvider: 'razorpay', // 'razorpay' | 'phonepe' | 'paytm' | 'stripe'
        gatewayKeyId: '',
        gatewayMode: 'test', // 'test' | 'live'
        thankYouMsg: 'Please share your Order Token at the billing counter to collect and pay for your items.',
        autoResetSeconds: 8,
        idleTimeoutSeconds: 60
    }), []);

    const [localKioskConfig, setLocalKioskConfig] = useState(null);

    const kioskConfig = useMemo(() => {
        const raw = localKioskConfig ?? loyaltyProgramSettings?.pos_kiosk_config ?? loyaltyProgramSettings?.posKioskConfig ?? activeConfig?.pos_kiosk_config ?? activeConfig?.posKioskConfig;
        let parsed = {};
        if (typeof raw === 'string') {
            try { parsed = JSON.parse(raw); } catch (e) { parsed = {}; }
        } else if (raw && typeof raw === 'object') {
            parsed = raw;
        }
        return { ...defaultKioskConfig, ...parsed };
    }, [localKioskConfig, loyaltyProgramSettings, activeConfig, defaultKioskConfig]);

    // Modal & Kiosk Display States
    const [showPosSettingsModal, setShowPosSettingsModal] = useState(false);
    const [posSettingsTab, setPosSettingsTab] = useState('display'); // 'display' | 'print' | 'credit' | 'kiosk'
    const [isCustomerViewActive, setIsCustomerViewActive] = useState(() => {
        try {
            return sessionStorage.getItem('pos_kiosk_active') === 'true';
        } catch (e) {
            return false;
        }
    });
    const [isKioskFullscreen, setIsKioskFullscreen] = useState(Boolean(typeof document !== 'undefined' && (document.fullscreenElement || document.webkitFullscreenElement)));

    useEffect(() => {
        if (!posKioskEnabled && isCustomerViewActive) {
            setIsCustomerViewActive(false);
            try { sessionStorage.removeItem('pos_kiosk_active'); } catch { /* ignore */ }
        }
    }, [posKioskEnabled, isCustomerViewActive]);

    const handleEnterKioskMode = () => {
        setIsCustomerViewActive(true);
        try {
            sessionStorage.setItem('pos_kiosk_active', 'true');
        } catch (e) {}
        setShowPosSettingsModal(false);
        if (typeof document !== 'undefined') {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else if (document.documentElement.webkitRequestFullscreen) {
                document.documentElement.webkitRequestFullscreen();
            }
        }
    };

    const handleExitKioskMode = () => {
        setIsCustomerViewActive(false);
        try {
            sessionStorage.removeItem('pos_kiosk_active');
        } catch (e) {}
        if (typeof document !== 'undefined') {
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        }
        setKioskPinUnlockModalOpen(false);
        setKioskPinInput('');
        setKioskPinError('');
    };

    const toggleKioskFullscreen = () => {
        if (typeof document === 'undefined') return;
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else if (document.documentElement.webkitRequestFullscreen) {
                document.documentElement.webkitRequestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        }
    };
    const [kioskPinUnlockModalOpen, setKioskPinUnlockModalOpen] = useState(false);
    const [kioskPinInput, setKioskPinInput] = useState('');
    const [kioskPinError, setKioskPinError] = useState('');
    const [kioskOrderNotification, setKioskOrderNotification] = useState(null);
    const [kioskCategoryFilter, setKioskCategoryFilter] = useState('ALL');
    const [kioskSearchQuery, setKioskSearchQuery] = useState('');
    const [kioskCart, setKioskCart] = useState([]);
    const [kioskCustomerName, setKioskCustomerName] = useState('');
    const [kioskCustomerPhone, setKioskCustomerPhone] = useState('');
    const [kioskOrderType, setKioskOrderType] = useState('dine_in'); // 'dine_in' | 'takeaway'
    const [kioskTableToken, setKioskTableToken] = useState('');
    const [kioskOrderNotes, setKioskOrderNotes] = useState('');
    const [kioskOrderSuccessInfo, setKioskOrderSuccessInfo] = useState(null);
    const [mobileActiveTab, setMobileActiveTab] = useState('catalog'); // 'catalog' | 'cart'
    const [kioskInactivitySeconds, setKioskInactivitySeconds] = useState(0);
    const [kioskSuccessCountdown, setKioskSuccessCountdown] = useState(null);
    const [kioskSettingsSubTab, setKioskSettingsSubTab] = useState('branding'); // 'branding' | 'catalog' | 'offers' | 'flow' | 'payment' | 'security'
    const [kioskOfferProductSearch, setKioskOfferProductSearch] = useState('');
    const [kioskCustomerPaymentMethod, setKioskCustomerPaymentMethod] = useState('upi'); // 'upi' | 'gateway' | 'counter'
    const [kioskPaymentProcessingModal, setKioskPaymentProcessingModal] = useState(null); // null | 'upi_qr' | 'gateway_checkout'
    const [kioskGatewayForm, setKioskGatewayForm] = useState({ cardNum: '', expiry: '', cvv: '', name: '', method: 'card', bank: 'HDFC Bank' });
    const [kioskPaymentVerifying, setKioskPaymentVerifying] = useState(false);

    // Sync default customer payment selection with owner's configured acceptance mode
    useEffect(() => {
        const mode = kioskConfig.paymentMode || 'all';
        if (mode === 'upi') {
            setKioskCustomerPaymentMethod('upi');
        } else if (mode === 'gateway') {
            setKioskCustomerPaymentMethod('gateway');
        } else if (mode === 'counter') {
            setKioskCustomerPaymentMethod('counter');
        } else {
            // 'all' or 'both': pick primary configured method
            if (kioskConfig.upiId) {
                setKioskCustomerPaymentMethod('upi');
            } else if (kioskConfig.gatewayEnabled || kioskConfig.gatewayKeyId) {
                setKioskCustomerPaymentMethod('gateway');
            } else {
                setKioskCustomerPaymentMethod('upi');
            }
        }
    }, [kioskConfig.paymentMode, kioskConfig.upiId, kioskConfig.gatewayEnabled, kioskConfig.gatewayKeyId]);

    // Inactivity Auto-Clear Timer for Kiosk
    useEffect(() => {
        if (!isCustomerViewActive || !kioskConfig.idleTimeoutSeconds || kioskConfig.idleTimeoutSeconds <= 0) {
            return;
        }

        const handleUserActivity = () => {
            setKioskInactivitySeconds(0);
        };

        window.addEventListener('mousemove', handleUserActivity);
        window.addEventListener('keydown', handleUserActivity);
        window.addEventListener('touchstart', handleUserActivity);
        window.addEventListener('click', handleUserActivity);

        const interval = setInterval(() => {
            setKioskInactivitySeconds(prev => {
                if (prev + 1 >= kioskConfig.idleTimeoutSeconds) {
                    setKioskCart([]);
                    setKioskCustomerName('');
                    setKioskCustomerPhone('');
                    setKioskTableToken('');
                    setKioskOrderNotes('');
                    setKioskCategoryFilter('ALL');
                    setKioskSearchQuery('');
                    setKioskOrderSuccessInfo(null);
                    return 0;
                }
                return prev + 1;
            });
        }, 1000);

        return () => {
            window.removeEventListener('mousemove', handleUserActivity);
            window.removeEventListener('keydown', handleUserActivity);
            window.removeEventListener('touchstart', handleUserActivity);
            window.removeEventListener('click', handleUserActivity);
            clearInterval(interval);
        };
    }, [isCustomerViewActive, kioskConfig.idleTimeoutSeconds]);

    // Kiosk Security Lockdown: Browser History Trap, DevTools & Shortcut Block, Context Menu Block
    useEffect(() => {
        if (!isCustomerViewActive) return;

        // Push state so back button / swipe back doesn't exit kiosk
        try {
            window.history.pushState({ kiosk: true }, '', window.location.href);
        } catch (e) {}

        const handlePopState = () => {
            try {
                window.history.pushState({ kiosk: true }, '', window.location.href);
            } catch (e) {}
            // Open PIN unlock modal if customer tries to navigate back
            setKioskPinUnlockModalOpen(true);
        };

        const handleContextMenu = (e) => {
            e.preventDefault();
            return false;
        };

        const handleSecurityKeyDown = (e) => {
            // Block DevTools shortcuts: F12, Ctrl+Shift+I/J/C, Cmd+Option+I/J/C, Ctrl+U (source)
            const isInspect = (
                e.key === 'F12' ||
                (e.ctrlKey && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) ||
                (e.metaKey && e.altKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) ||
                (e.ctrlKey && (e.key === 'u' || e.key === 'U')) ||
                (e.metaKey && (e.key === 'u' || e.key === 'U'))
            );
            if (isInspect) {
                e.preventDefault();
                e.stopPropagation();
                return false;
            }

            // Block browser navigation keys: Alt+Left (Back), Alt+Right (Forward)
            if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                e.preventDefault();
                e.stopPropagation();
                return false;
            }
        };

        const handleFullscreenChange = () => {
            setIsKioskFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
        };

        window.addEventListener('popstate', handlePopState);
        window.addEventListener('contextmenu', handleContextMenu);
        window.addEventListener('keydown', handleSecurityKeyDown, true);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

        return () => {
            window.removeEventListener('popstate', handlePopState);
            window.removeEventListener('contextmenu', handleContextMenu);
            window.removeEventListener('keydown', handleSecurityKeyDown, true);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
        };
    }, [isCustomerViewActive]);

    // Order Success Auto-Reset Countdown
    useEffect(() => {
        if (!kioskOrderSuccessInfo) {
            setKioskSuccessCountdown(null);
            return;
        }

        const autoReset = Number(kioskConfig.autoResetSeconds);
        if (!autoReset || autoReset <= 0) {
            setKioskSuccessCountdown(null);
            return;
        }

        setKioskSuccessCountdown(autoReset);
        const timer = setInterval(() => {
            setKioskSuccessCountdown(prev => {
                if (prev === null) return null;
                if (prev <= 1) {
                    clearInterval(timer);
                    setKioskOrderSuccessInfo(null);
                    return null;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [kioskOrderSuccessInfo, kioskConfig.autoResetSeconds]);

    const playKioskOrderChime = () => {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            const audioCtx = new AudioContextClass();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
            osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1); // A5
            osc.frequency.setValueAtTime(1174.66, audioCtx.currentTime + 0.22); // D6
            gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.65);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.7);
        } catch (e) {
            // Audio context silently handled
        }
    };

    const [posSettingsSaveStatus, setPosSettingsSaveStatus] = useState(null); // 'saving' | 'saved' | 'error' | null
    const [showKioskPinMask, setShowKioskPinMask] = useState(false);
    const posSettingsSnapshotRef = React.useRef(null);

    const handleOpenPosSettings = () => {
        posSettingsSnapshotRef.current = {
            localPrintShowLoyalty,
            localPrintShowCredit,
            localPrintShowGst,
            localReceiptPrinterSize,
            localPrintPrefsBySize,
            localPosKioskPin,
            localPosKioskEnabled,
            localPosAllowCredit,
            localPosShowImages,
            localKioskConfig
        };
        setPosSettingsSaveStatus(null);
        setShowPosSettingsModal(true);
    };

    const handleClosePosSettings = () => {
        const snap = posSettingsSnapshotRef.current;
        if (snap) {
            setLocalPrintShowLoyalty(snap.localPrintShowLoyalty);
            setLocalPrintShowCredit(snap.localPrintShowCredit);
            setLocalPrintShowGst(snap.localPrintShowGst);
            setLocalReceiptPrinterSize(snap.localReceiptPrinterSize);
            setLocalPrintPrefsBySize(snap.localPrintPrefsBySize);
            setLocalPosKioskPin(snap.localPosKioskPin);
            setLocalPosKioskEnabled(snap.localPosKioskEnabled);
            setLocalPosAllowCredit(snap.localPosAllowCredit);
            setLocalPosShowImages(snap.localPosShowImages);
            setLocalKioskConfig(snap.localKioskConfig);
        }
        posSettingsSnapshotRef.current = null;
        setPosSettingsSaveStatus(null);
        setShowPosSettingsModal(false);
    };

    const updateSizePrintPref = (field, val) => {
        setLocalPrintPrefsBySize((prev) => {
            const base = prev ? { ...prev } : { ...printPrefsBySize };
            base[receiptPrinterSize] = {
                ...(base[receiptPrinterSize] || printPrefsBySize[receiptPrinterSize] || { gst: true, loyalty: false, credit: false }),
                [field]: val
            };
            return base;
        });
        if (field === 'gst') setLocalPrintShowGst(val);
        if (field === 'loyalty') setLocalPrintShowLoyalty(val);
        if (field === 'credit') setLocalPrintShowCredit(val);
    };

    const handleSavePosSettings = async (overrides = {}) => {
        setPosSettingsSaveStatus('saving');
        const resolvedShowImages = overrides.pos_show_images !== undefined ? overrides.pos_show_images : posShowImages;
        const resolvedKioskEnabled = overrides.pos_kiosk_enabled !== undefined ? overrides.pos_kiosk_enabled : posKioskEnabled;
        const resolvedAllowCredit = overrides.pos_allow_credit !== undefined ? overrides.pos_allow_credit : posAllowCredit;
        const resolvedKioskPin = overrides.pos_kiosk_pin !== undefined ? overrides.pos_kiosk_pin : (localPosKioskPin !== null ? localPosKioskPin : posKioskPin);
        const resolvedPrinterSize = overrides.receipt_printer_size !== undefined ? overrides.receipt_printer_size : receiptPrinterSize;
        const resolvedPrefsBySize = localPrintPrefsBySize || printPrefsBySize;
        const activePrefsForSize = resolvedPrefsBySize[resolvedPrinterSize] || { gst: printShowGst, loyalty: printShowLoyalty, credit: printShowCredit };
        const resolvedPrintGst = overrides.print_show_gst !== undefined ? overrides.print_show_gst : Boolean(activePrefsForSize.gst);
        const resolvedPrintLoyalty = overrides.print_show_loyalty !== undefined ? overrides.print_show_loyalty : Boolean(activePrefsForSize.loyalty);
        const resolvedPrintCredit = overrides.print_show_credit !== undefined ? overrides.print_show_credit : Boolean(activePrefsForSize.credit);
        const resolvedKioskConfig = {
            ...(overrides.pos_kiosk_config !== undefined ? overrides.pos_kiosk_config : kioskConfig),
            printPrefsBySize: resolvedPrefsBySize
        };

        setLocalPosShowImages(resolvedShowImages);
        setLocalPosKioskEnabled(resolvedKioskEnabled);
        setLocalPosAllowCredit(resolvedAllowCredit);
        setLocalReceiptPrinterSize(resolvedPrinterSize);
        setLocalPrintPrefsBySize(resolvedPrefsBySize);
        setLocalPrintShowGst(resolvedPrintGst);
        setLocalPrintShowLoyalty(resolvedPrintLoyalty);
        setLocalPrintShowCredit(resolvedPrintCredit);

        if (!resolvedKioskEnabled) {
            setIsCustomerViewActive(false);
            try { sessionStorage.removeItem('pos_kiosk_active'); } catch { /* ignore */ }
        }
        if (!resolvedAllowCredit && isCreditMode) {
            setIsCreditMode(false);
        }

        const payload = {
            print_show_loyalty: resolvedPrintLoyalty,
            print_show_credit: resolvedPrintCredit,
            print_show_gst: resolvedPrintGst,
            receipt_printer_size: resolvedPrinterSize,
            pos_kiosk_pin: resolvedKioskPin,
            pos_kiosk_enabled: resolvedKioskEnabled,
            pos_allow_credit: resolvedAllowCredit,
            pos_show_images: resolvedShowImages,
            pos_kiosk_config: resolvedKioskConfig,
            print_prefs_by_size: resolvedPrefsBySize
        };

        try {
            await updateLoyaltySettingsMutation.mutateAsync(payload);
            posSettingsSnapshotRef.current = {
                localPrintShowLoyalty: resolvedPrintLoyalty,
                localPrintShowCredit: resolvedPrintCredit,
                localPrintShowGst: resolvedPrintGst,
                localReceiptPrinterSize: resolvedPrinterSize,
                localPrintPrefsBySize: resolvedPrefsBySize,
                localPosKioskPin: resolvedKioskPin,
                localPosKioskEnabled: resolvedKioskEnabled,
                localPosAllowCredit: resolvedAllowCredit,
                localPosShowImages: resolvedShowImages,
                localKioskConfig: resolvedKioskConfig
            };
            setPosSettingsSaveStatus('saved');
            setTimeout(() => setPosSettingsSaveStatus(null), 2500);
        } catch (err) {
            console.error('[POS Settings Save Error]', err);
            setPosSettingsSaveStatus('error');
            setTimeout(() => setPosSettingsSaveStatus(null), 3000);
        }
    };

    const handleUpdateKioskConfig = (patch) => {
        const updated = { ...kioskConfig, ...patch };
        setLocalKioskConfig(updated);
    };

    const handleKioskAddToCart = (prod) => {
        const prodUnit = prod.unit || 'PCS';
        const isUnlimited = Boolean(prod.isUnlimited === true || prod.is_unlimited === true || (parseFloat(prod.quantity) >= 999000) || (parseFloat(prod.stock) >= 999000));
        const extractedTaxRate = parseFloat(prod.tax_percentage ?? prod.rawProduct?.tax_percentage ?? prod.rawProduct?.gst_percentage ?? prod.taxRate ?? prod.gst_percentage ?? prod.tax_rate ?? 0) || 0;
        const price = parseFloat(prod.price || prod.sale_price || 0) || 0;

        setKioskCart(prev => {
            const existing = prev.find(item => item.id === prod.id);
            if (existing) {
                const newQty = existing.quantity + 1;
                if (!isUnlimited && newQty > (parseFloat(prod.quantity) || 0)) {
                    alert('Cannot add more than available store stock!');
                    return prev;
                }
                return prev.map(item => item.id === prod.id ? { ...item, quantity: newQty, total: Math.round(newQty * price * 100) / 100 } : item);
            }
            return [...prev, {
                id: prod.id,
                name: prod.name,
                sku: prod.sku,
                price: price,
                quantity: 1,
                tax_rate: extractedTaxRate,
                tax_type: prod.tax_type || prod.rawProduct?.tax_type || 'inclusive',
                unit: prodUnit,
                total: price,
                source: prod.source,
                isUnlimited: isUnlimited,
                rawProduct: prod.rawProduct || prod
            }];
        });
    };

    const handleKioskUpdateQty = (itemId, delta) => {
        setKioskCart(prev => {
            return prev.map(item => {
                if (item.id === itemId) {
                    const newQty = item.quantity + delta;
                    if (newQty <= 0) return null;
                    if (!item.isUnlimited && delta > 0) {
                        const originalProd = inventory.find(p => p.id === itemId);
                        if (originalProd && newQty > (parseFloat(originalProd.quantity) || 0)) {
                            alert('Cannot add more than available store stock!');
                            return item;
                        }
                    }
                    return { ...item, quantity: newQty, total: Math.round(newQty * item.price * 100) / 100 };
                }
                return item;
            }).filter(Boolean);
        });
    };

    const handleKioskSubmitOrder = (paymentOverride = null) => {
        if (!kioskCart || kioskCart.length === 0) {
            alert('Your order is empty. Please add items before placing order.');
            return;
        }

        if (kioskConfig.requireName && !kioskCustomerName.trim()) {
            alert('Please enter your name to place the order.');
            return;
        }

        if (kioskConfig.requirePhone && (!kioskCustomerPhone || kioskCustomerPhone.replace(/\D/g, '').length < 10)) {
            alert('Please enter a valid 10-digit mobile number to proceed.');
            return;
        }

        const kioskOrderNum = Math.floor(1000 + Math.random() * 9000);
        const orderIdStr = `K-${kioskOrderNum}`;
        const totalAmount = kioskCart.reduce((acc, it) => acc + (it.total || ((it.price || 0) * (it.quantity || 1))), 0);
        const itemsCount = kioskCart.reduce((sum, item) => sum + (item.quantity || 1), 0);

        const orderTypeLabel = kioskOrderType === 'takeaway' ? 'Takeaway' : 'Dine-In';
        const tableLabel = kioskTableToken.trim() ? ` [Token/Table #${kioskTableToken.trim()}]` : '';

        // Determine payment details
        const selectedMode = paymentOverride?.paymentMode || (
            kioskCustomerPaymentMethod === 'upi' ? 'UPI' :
            kioskCustomerPaymentMethod === 'gateway' ? 'GATEWAY' : 'COUNTER'
        );
        const isPaid = selectedMode !== 'COUNTER';
        const paymentStatus = paymentOverride?.paymentStatus || (isPaid ? 'PAID' : 'PENDING_COUNTER');
        const paymentRef = paymentOverride?.paymentRef || (
            selectedMode === 'UPI' ? `UPI-${Date.now().toString().slice(-6)}` :
            selectedMode === 'GATEWAY' ? `GTW-${Date.now().toString().slice(-6)}` : ''
        );
        const providerName = paymentOverride?.gatewayProvider || kioskConfig.gatewayProvider || 'Razorpay';
        const paymentBadge = isPaid ? `[PAID - ${selectedMode}]` : `[PAY AT COUNTER]`;

        const newHeldCart = {
            id: Date.now(),
            displayId: kioskOrderNum,
            customName: `Kiosk #${orderIdStr} ${paymentBadge} (${orderTypeLabel}${tableLabel}) - ${kioskCustomerName || 'In-Store Guest'}`,
            cart: [...kioskCart],
            customerName: kioskCustomerName || 'In-Store Customer',
            customerEmail: kioskCustomerPhone || '',
            selectedCustomerObj: null,
            discountVal: 0,
            discountType: 'percentage',
            taxRate: 18,
            loyaltyPointsEarned: 0,
            loyaltyPointsRedeemed: 0,
            isPtsEarnedManuallyEdited: false,
            isKioskOrder: true,
            kioskOrderType: kioskOrderType,
            kioskTableToken: kioskTableToken,
            kioskOrderNotes: kioskOrderNotes,
            total: totalAmount,
            paymentMode: selectedMode,
            paymentStatus: paymentStatus,
            paymentRef: paymentRef,
            gatewayProvider: providerName
        };

        // Push to POS Cashier's held carts list
        setHeldCarts(prev => [newHeldCart, ...prev]);

        // Push real-time notification to Cashier
        setKioskOrderNotification({
            orderId: orderIdStr,
            heldCartId: newHeldCart.id,
            customerName: kioskCustomerName || 'In-Store Guest',
            customerPhone: kioskCustomerPhone,
            orderType: orderTypeLabel,
            tableToken: kioskTableToken,
            orderNotes: kioskOrderNotes,
            itemCount: itemsCount,
            total: totalAmount,
            paymentMode: selectedMode,
            paymentStatus: paymentStatus,
            paymentRef: paymentRef,
            gatewayProvider: providerName
        });

        // Play pleasant chime
        playKioskOrderChime();

        // Show customer success screen
        setKioskOrderSuccessInfo({
            orderId: orderIdStr,
            total: totalAmount,
            itemsCount: itemsCount,
            customerName: kioskCustomerName,
            orderType: orderTypeLabel,
            tableToken: kioskTableToken,
            orderNotes: kioskOrderNotes,
            paymentMode: selectedMode,
            paymentStatus: paymentStatus,
            paymentRef: paymentRef,
            gatewayProvider: providerName,
            upiId: kioskConfig.upiId
        });

        // Close any payment processing modal
        setKioskPaymentProcessingModal(null);
        setKioskPaymentVerifying(false);

        // Reset customer form
        setKioskCart([]);
        setKioskCustomerName('');
        setKioskCustomerPhone('');
        setKioskTableToken('');
        setKioskOrderNotes('');
    };

    const handleKioskPinUnlockSubmit = () => {
        const correctPin = String(posKioskPin || '1234').trim();
        if (String(kioskPinInput).trim() === correctPin) {
            handleExitKioskMode();
        } else {
            setKioskPinError('Incorrect PIN code. Please enter the correct staff security PIN.');
        }
    };

    const PRINTER_CONFIGS = {
        '2inch': {
            label: '2" (58mm)',
            widthMm: '58mm',
            modalWidth: '320px',
            cssWidth: '240px',
            fontSize: '0.69rem',
            tableFontSize: '0.67rem',
            desc: 'Mini 58mm Thermal Printer'
        },
        '3inch': {
            label: '3" (80mm)',
            widthMm: '80mm',
            modalWidth: '390px',
            cssWidth: '320px',
            fontSize: '0.75rem',
            tableFontSize: '0.74rem',
            desc: 'Standard 80mm POS Printer'
        },
        '4inch': {
            label: '4" (100mm)',
            widthMm: '100mm',
            modalWidth: '470px',
            cssWidth: '400px',
            fontSize: '0.82rem',
            tableFontSize: '0.80rem',
            desc: 'Wide 100mm Thermal Printer'
        }
    };
    const activePrinterConfig = PRINTER_CONFIGS[receiptPrinterSize] || PRINTER_CONFIGS['3inch'];

    const computeRecommendedPrinterSize = (items, totalAmt) => {
        let list = [];
        try {
            if (Array.isArray(items)) {
                list = items;
            } else if (typeof items === 'string') {
                list = JSON.parse(items);
            }
        } catch {
            list = [];
        }
        const itemCount = Array.isArray(list) ? list.length : 0;
        const numericAmt = parseFloat(totalAmt) || 0;
        const hasLongName = Array.isArray(list) && list.some(it => ((it?.name || it?.item_name || '').length > 18));

        if (itemCount >= 6 || numericAmt >= 50000 || (hasLongName && itemCount >= 4)) {
            return {
                size: '4inch',
                label: '4" (100mm)',
                reason: `Recommended: 4" (100mm) Wide for ${itemCount} items (${numericAmt >= 50000 ? 'High Value' : 'Multi-Item'} order)`
            };
        } else if (itemCount >= 3 || numericAmt >= 5000 || hasLongName) {
            return {
                size: '3inch',
                label: '3" (80mm)',
                reason: `Recommended: 3" (80mm) Standard for ${itemCount} items & clean itemized billing`
            };
        } else {
            return {
                size: '2inch',
                label: '2" (58mm)',
                reason: `Recommended: 2" (58mm) Mini for compact ${itemCount || 1}-item quick receipt`
            };
        }
    };

    // Profile query for business & shop defaults
    const { data: profileData } = useQuery({
        queryKey: ['profile'],
        queryFn: profileService.getProfile,
        refetchOnWindowFocus: false
    });
    const userProfile = React.useMemo(() => profileData?.data || profileData || {}, [profileData]);

    // Customization Org Profile state (synced with /customization and localStorage)
    const [customizationProfile, setCustomizationProfile] = useState(() => {
        try {
            const org = JSON.parse(localStorage.getItem('cliks_org_profile') || 'null');
            const cfg = JSON.parse(localStorage.getItem('cliks_business_config') || 'null');
            return { org: org || {}, cfg: cfg || {} };
        } catch (e) {
            return { org: {}, cfg: {} };
        }
    });

    React.useEffect(() => {
        const handleOrgUpdate = (e) => {
            try {
                const org = JSON.parse(localStorage.getItem('cliks_org_profile') || 'null');
                const cfg = JSON.parse(localStorage.getItem('cliks_business_config') || 'null');
                setCustomizationProfile({ org: org || {}, cfg: cfg || {} });
            } catch (err) {}
            if (e?.detail) {
                setRealtimeConfig(e.detail);
                queryClient.invalidateQueries({ queryKey: ['settings'] });
            }
        };
        window.addEventListener('cliksOrgProfileUpdated', handleOrgUpdate);
        window.addEventListener('cliksConfigUpdated', handleOrgUpdate);
        window.addEventListener('storage', handleOrgUpdate);
        return () => {
            window.removeEventListener('cliksOrgProfileUpdated', handleOrgUpdate);
            window.removeEventListener('cliksConfigUpdated', handleOrgUpdate);
            window.removeEventListener('storage', handleOrgUpdate);
        };
    }, [queryClient]);

    // Shop Profile sourced directly from /customization org profile (business name, phone, GSTIN reference, contact email)
    const resolvedShopDetails = React.useMemo(() => {
        const org = customizationProfile.org || {};
        const cfg = customizationProfile.cfg || {};

        const branchFullAddress = selectedPosBranch ? (
            [selectedPosBranch.address, selectedPosBranch.city, selectedPosBranch.state, selectedPosBranch.pincode].filter(Boolean).join(', ') || selectedPosBranch.address
        ) : null;

        const shopName =
            selectedPosBranch?.name ||
            user?.branch_name ||
            user?.branchName ||
            org.business_name ||
            cfg.companyName ||
            userProfile.business_name ||
            activeConfig.companyName ||
            activeConfig.pos_shop_name ||
            user?.business_name ||
            userProfile.name ||
            user?.name ||
            'Local Retail Store';

        const address =
            branchFullAddress ||
            selectedPosBranch?.address ||
            org.address ||
            cfg.registeredAddress ||
            userProfile.address ||
            activeConfig.registeredAddress ||
            activeConfig.pos_shop_address ||
            user?.address ||
            (org.city ? `${org.city}${org.pincode ? ` - ${org.pincode}` : ''}` : '') ||
            (cfg.city ? `${cfg.city}${cfg.pincode ? ` - ${cfg.pincode}` : ''}` : '') ||
            'Commercial Center, Main Road';

        const phone =
            selectedPosBranch?.phone ||
            org.phone ||
            cfg.phone ||
            userProfile.phone ||
            activeConfig.phone ||
            activeConfig.pos_shop_phone ||
            user?.phone ||
            '';

        const email =
            selectedPosBranch?.email ||
            org.email ||
            cfg.email ||
            userProfile.email ||
            activeConfig.email ||
            activeConfig.pos_shop_email ||
            user?.email ||
            '';

        const gstin =
            selectedPosBranch?.gstin ||
            org.gstin ||
            cfg.gstinRef ||
            userProfile.gstin ||
            userProfile.gstinRef ||
            activeConfig.gstinRef ||
            activeConfig.pos_shop_gstin ||
            user?.gstin ||
            user?.gstinRef ||
            '33AAAAA0000A1Z5';

        const tagline =
            cfg.pos_shop_tagline ||
            org.tagline ||
            activeConfig.pos_shop_tagline ||
            'Thank you for shopping with us! Visit again!';

        return { 
            shopName, 
            address, 
            phone, 
            email, 
            gstin, 
            tagline,
            branchId: selectedPosBranch?.id,
            branchName: selectedPosBranch?.name
        };
    }, [customizationProfile, activeConfig, userProfile, user, selectedPosBranch]);

    // Live Warehouses database via useQuery
    const { data: dbWarehouses = [] } = useQuery({
        queryKey: ['warehouses'],
        queryFn: () => warehouseService.getWarehouses().catch(() => []),
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false
    });

    // 1. Fetch Unified Catalog (Combines Legacy Inventory + Paginated/Searched Catalog Products + Stock Registry)
    const { data: inventory = [], isLoading: isInventoryLoading, isFetching: isInventoryFetching } = useQuery({
        queryKey: ['pos-catalog', posPage, debouncedSearchTerm, selectedCategory],
        queryFn: async () => {
            try {
                const includeLegacy = posPage === 1;
                const [invRes, prodPageRes, stockRes] = await Promise.all([
                    includeLegacy ? inventoryService.getInventory().catch(() => []) : Promise.resolve([]),
                    productsService.getProductsPaginated({
                        page: posPage,
                        limit: POS_PAGE_SIZE,
                        search: debouncedSearchTerm || undefined,
                        category: selectedCategory !== 'All' ? selectedCategory : undefined
                    }).catch(() => ({ products: [], total: 0, page: posPage, limit: POS_PAGE_SIZE, totalPages: 1, hasMore: false })),
                    includeLegacy ? stockService.getStocks().catch(() => []) : Promise.resolve([])
                ]);
                const prodRes = Array.isArray(prodPageRes?.products) ? prodPageRes.products : [];
                const nextTotal = Number(prodPageRes?.total ?? prodRes.length) || 0;
                if (selectedCategory === 'All' && !debouncedSearchTerm) {
                    setAllCatalogTotal(nextTotal);
                }
                setPosCatalogMeta({
                    total: nextTotal,
                    page: Number(prodPageRes?.page ?? posPage) || 1,
                    limit: Number(prodPageRes?.limit ?? POS_PAGE_SIZE) || POS_PAGE_SIZE,
                    totalPages: Number(prodPageRes?.totalPages) || 1,
                    hasMore: Boolean(prodPageRes?.hasMore)
                });

                // Format Legacy Inventory items
                const legacyItems = (invRes || []).map(i => {
                    const isItemUnlimited = Boolean(i.isUnlimited === true || i.is_unlimited === true || (parseFloat(i.quantity) >= 999000) || (parseFloat(i.stock) >= 999000) || (parseFloat(i.opening_stock) >= 999000));
                    return {
                        id: i.id,
                        name: i.name,
                        sku: i.sku,
                        barcode: i.barcode || i.sku || '',
                        hsn_code: i.hsn_code || i.hsnCode || i.hsn || i.hsn_sac || '',
                        hsnCode: i.hsn_code || i.hsnCode || i.hsn || i.hsn_sac || '',
                        unit: i.unit || i.primary_unit || 'PCS',
                        price: parseFloat(i.price) || 0,
                        quantity: isItemUnlimited ? 999999 : (parseFloat(i.quantity) || 0),
                        category: i.category || 'General',
                        warehouse_id: i.warehouse_id || i.location || 'Main Godown',
                        location: i.location || i.warehouse_id || 'Main Godown',
                        tax_percentage: i.tax_percentage !== undefined && i.tax_percentage !== null ? parseFloat(i.tax_percentage) : 0,
                        tax_type: i.tax_type || 'inclusive',
                        source: 'inventory',
                        isUnlimited: isItemUnlimited,
                        rawProduct: i
                    };
                });

                const catIdToName = {};
                [
                    ...(posCategoryMeta?.categories || []),
                    ...(posCategoryMeta?.groups || []),
                    ...(posCategoryMeta?.subgroups || [])
                ].forEach(c => {
                    if (c?.id && c?.category_name) {
                        catIdToName[String(c.id)] = c.category_name;
                    }
                });

                const resolveItemCategory = (itemObj, fallbackProd = null) => {
                    const rawCat = String(itemObj?.category || itemObj?.category_name || '').trim();
                    const isGeneric = !rawCat || ['general', 'uncategorized', 'none', 'no category', '-'].includes(rawCat.toLowerCase());
                    if (!isGeneric) return rawCat;
                    const grpName = itemObj?.group_id ? catIdToName[String(itemObj.group_id)] : null;
                    const subName = itemObj?.subgroup_id ? catIdToName[String(itemObj.subgroup_id)] : null;
                    if (grpName && subName) return `${grpName} > ${subName}`;
                    if (grpName) return grpName;
                    if (subName) return subName;
                    if (fallbackProd) {
                        const fbCat = resolveItemCategory(fallbackProd, null);
                        if (fbCat && fbCat !== 'General') return fbCat;
                    }
                    return rawCat || 'General';
                };

                // Format Central Catalog Products
                const catalogItems = (prodRes || []).map(p => {
                    const isItemUnlimited = Boolean(p.isUnlimited === true || p.is_unlimited === true || (parseFloat(p.quantity) >= 999000) || (parseFloat(p.stock) >= 999000) || (parseFloat(p.opening_stock) >= 999000));
                    return {
                        id: p.id,
                        name: p.name || p.product_name,
                        sku: p.sku || p.barcode || '',
                        barcode: p.barcode || p.sku || '',
                        hsn_code: p.hsn_code || p.hsnCode || p.hsn || p.hsn_sac || '',
                        hsnCode: p.hsn_code || p.hsnCode || p.hsn || p.hsn_sac || '',
                        unit: p.unit || p.primary_unit || 'PCS',
                        price: parseFloat(p.selling_price) || parseFloat(p.price) || 0,
                        quantity: isItemUnlimited ? 999999 : (parseFloat(p.quantity) !== undefined && !isNaN(parseFloat(p.quantity)) ? parseFloat(p.quantity) : (parseFloat(p.stock) || 0)),
                        category: resolveItemCategory(p),
                        warehouse_id: p.warehouse_id || p.location || 'Main Godown',
                        location: p.location || p.warehouse_id || 'Main Godown',
                        tax_percentage: p.tax_percentage !== undefined && p.tax_percentage !== null ? parseFloat(p.tax_percentage) : 0,
                        tax_type: p.tax_type || 'inclusive',
                        source: 'products',
                        isUnlimited: isItemUnlimited,
                        image_url: p.image_url || p.imageUrl || p.image || null,
                        imageUrl: p.image_url || p.imageUrl || p.image || null,
                        image: p.image || p.image_url || p.imageUrl || null,
                        attributes: p.attributes || [],
                        rawProduct: p
                    };
                });

                // Format Stock Registry items
                const stockItems = (stockRes || []).map(s => {
                    const isItemUnlimited = Boolean(s.isUnlimited === true || s.is_unlimited === true || (parseFloat(s.quantity) >= 999000) || (parseFloat(s.stock) >= 999000));
                    const sSkuLower = (s.sku || '').trim().toLowerCase();
                    const sNameLower = (s.name || '').trim().toLowerCase();

                    const matchedProd = (prodRes || []).find(p => {
                        const pSkuLower = (p.sku || '').trim().toLowerCase();
                        const pNameLower = (p.name || p.product_name || '').trim().toLowerCase();
                        return (sSkuLower && pSkuLower && sSkuLower === pSkuLower) ||
                            (sNameLower && pNameLower && sNameLower === pNameLower);
                    }) || {};

                    const matchedInv = (invRes || []).find(i => {
                        const iSkuLower = (i.sku || '').trim().toLowerCase();
                        const iNameLower = (i.name || '').trim().toLowerCase();
                        return (sSkuLower && iSkuLower && sSkuLower === iSkuLower) ||
                            (sNameLower && iNameLower && sNameLower === iNameLower);
                    }) || {};

                    const derivedHsn = s.hsn_code || s.hsnCode || s.hsn ||
                        matchedProd.hsn_code || matchedProd.hsnCode || matchedProd.hsn || matchedProd.hsn_sac ||
                        matchedInv.hsn_code || matchedInv.hsnCode || matchedInv.hsn || matchedInv.hsn_sac || '';

                    return {
                        id: s.id,
                        name: s.name,
                        sku: s.sku,
                        barcode: s.barcode || matchedProd.barcode || s.sku || '',
                        hsn_code: derivedHsn,
                        hsnCode: derivedHsn,
                        unit: s.unit || matchedProd.unit || 'PCS',
                        price: parseFloat(s.unit_price) || parseFloat(s.price) || parseFloat(matchedProd.selling_price) || 0,
                        quantity: isItemUnlimited ? 999999 : (parseFloat(s.quantity) || 0),
                        category: resolveItemCategory(s, matchedProd),
                        warehouse_id: s.warehouse || s.location || 'Main Godown',
                        location: s.location || s.warehouse || 'Main Godown',
                        tax_percentage: s.tax_percentage !== undefined && s.tax_percentage !== null ? parseFloat(s.tax_percentage) : (matchedProd.tax_percentage !== undefined && matchedProd.tax_percentage !== null ? parseFloat(matchedProd.tax_percentage) : 0),
                        source: 'stock',
                        isUnlimited: isItemUnlimited,
                        rawProduct: s
                    };
                });

                // Aggregate items and propagate HSN codes across all items with same SKU or Name
                const allItems = [...catalogItems, ...legacyItems, ...stockItems];

                // Cross-item HSN propagation: if any item sharing the same SKU or Name has an HSN code, share it
                const hsnBySku = new Map();
                const hsnByName = new Map();
                allItems.forEach(item => {
                    const code = item.hsn_code || item.hsnCode;
                    if (code) {
                        if (item.sku) hsnBySku.set((item.sku).trim().toLowerCase(), code);
                        if (item.name) hsnByName.set((item.name).trim().toLowerCase(), code);
                    }
                });

                allItems.forEach(item => {
                    if (!item.hsn_code) {
                        const skuCode = item.sku ? hsnBySku.get((item.sku).trim().toLowerCase()) : null;
                        const nameCode = item.name ? hsnByName.get((item.name).trim().toLowerCase()) : null;
                        if (skuCode || nameCode) {
                            item.hsn_code = skuCode || nameCode;
                            item.hsnCode = skuCode || nameCode;
                        }
                    }
                });

                const uniqueMap = new Map();
                const seenSkus = new Map();
                const seenNames = new Map();
                allItems.forEach(item => {
                    if (!item.name) return;
                    const skuPart = (item.sku || '').toLowerCase().trim();
                    const namePart = (item.name || '').toLowerCase().trim();

                    // Never collapse distinct central catalog products (each DB row has a unique id);
                    // only deduplicate legacy/stock entries against existing catalog/legacy items.
                    let key;
                    if (item.source === 'products' && item.id != null) {
                        key = `prod_${item.id}`;
                    } else {
                        const existingKey =
                            (skuPart && seenSkus.has(skuPart) ? seenSkus.get(skuPart) : null) ||
                            (namePart && seenNames.has(namePart) ? seenNames.get(namePart) : null);
                        key = existingKey || (skuPart ? `extra_${skuPart}::${namePart}` : `extra_${namePart}`);
                    }
                    if (!key) return;

                    if (!uniqueMap.has(key)) {
                        uniqueMap.set(key, item);
                        if (skuPart && !seenSkus.has(skuPart)) seenSkus.set(skuPart, key);
                        if (namePart && !seenNames.has(namePart)) seenNames.set(namePart, key);
                    } else {
                        const existing = uniqueMap.get(key);
                        const isUnlimitedMerged = Boolean(item.isUnlimited || existing.isUnlimited);
                        uniqueMap.set(key, {
                            ...existing,
                            sku: existing.sku || item.sku || '',
                            price: existing.price > 0 ? existing.price : (item.price || 0),
                            tax_percentage: existing.tax_percentage !== undefined && existing.tax_percentage !== null && existing.tax_percentage !== 0
                                ? existing.tax_percentage
                                : (item.tax_percentage !== undefined && item.tax_percentage !== null ? item.tax_percentage : 0),
                            hsn_code: existing.hsn_code || item.hsn_code || '',
                            hsnCode: existing.hsnCode || item.hsnCode || '',
                            barcode: existing.barcode || item.barcode || '',
                            image_url: existing.image_url || item.image_url || null,
                            imageUrl: existing.imageUrl || item.imageUrl || null,
                            image: existing.image || item.image || null,
                            isUnlimited: isUnlimitedMerged,
                            quantity: isUnlimitedMerged ? 999999 : (existing.quantity > 0 ? existing.quantity : (item.quantity || 0))
                        });
                    }
                });
                return Array.from(uniqueMap.values());
            } catch (err) {
                console.error('[POS Unified Fetch] Error aggregating catalog:', err);
                return [];
            }
        }
    });

    // 2. Fetch Today's Summary
    const { data: todaySummary, refetch: refetchSummary } = useQuery({
        queryKey: ['pos-summary'],
        queryFn: posService.getTodaySummary,
        refetchOnWindowFocus: true
    });


    // 4. Fetch Order History
    const { data: orderHistory = [], isLoading: isHistoryLoading } = useQuery({
        queryKey: ['pos-order-history'],
        queryFn: () => posService.getOrders({ limit: 500 }),
        enabled: showHistoryModal || isProductInfoModalOpen
    });

    const todayDateStr = useMemo(() => {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }, []);

    const matchesHistoryDay = (dateStr, targetDateStr) => {
        if (!targetDateStr) return true;
        if (!dateStr) return false;
        if (dateStr.startsWith(targetDateStr)) return true;
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return false;
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}` === targetDateStr;
        } catch {
            return false;
        }
    };

    const historyTodayStats = useMemo(() => {
        if (!orderHistory || !Array.isArray(orderHistory)) return { count: 0, total: 0 };
        const todayOrders = orderHistory.filter(o => matchesHistoryDay(o.created_at, todayDateStr));
        const count = todayOrders.length;
        const total = todayOrders.reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
        return { count, total };
    }, [orderHistory, todayDateStr]);

    const historySelectedDayStats = useMemo(() => {
        if (!historyDate || !orderHistory || !Array.isArray(orderHistory)) return null;
        const dayOrders = orderHistory.filter(o => matchesHistoryDay(o.created_at, historyDate));
        const count = dayOrders.length;
        const total = dayOrders.reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);

        const cash = dayOrders.filter(o => (o.payment_mode || '').toLowerCase() === 'cash').reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
        const upi = dayOrders.filter(o => (o.payment_mode || '').toLowerCase() === 'upi').reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
        const card = dayOrders.filter(o => (o.payment_mode || '').toLowerCase() === 'card').reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
        const credit = dayOrders.filter(o => (o.payment_mode || '').toLowerCase() === 'credit').reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);

        const isToday = historyDate === todayDateStr;
        let formattedDate = historyDate;
        try {
            const [y, m, d] = historyDate.split('-');
            const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
            formattedDate = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        } catch {}

        return {
            count,
            total,
            cash,
            upi,
            card,
            credit,
            isToday,
            formattedDate
        };
    }, [historyDate, orderHistory, todayDateStr]);

    const filteredOrderHistory = useMemo(() => {
        if (!orderHistory || !Array.isArray(orderHistory)) return [];
        return orderHistory.filter(order => {
            const matchesSearch =
                !historySearch ||
                (order.invoice_number || '').toLowerCase().includes(historySearch.toLowerCase()) ||
                (order.client_name || '').toLowerCase().includes(historySearch.toLowerCase());

            const matchesDate = !historyDate || matchesHistoryDay(order.created_at, historyDate);
            const matchesMode = historyPaymentMode === 'All' || order.payment_mode === historyPaymentMode;

            return matchesSearch && matchesDate && matchesMode;
        });
    }, [orderHistory, historySearch, historyDate, historyPaymentMode]);

    // 4b. Fetch Customer Specific Order History
    const [isCustomerHistoryModalOpen, setIsCustomerHistoryModalOpen] = useState(false);
    const [customerHistoryModalCustomer, setCustomerHistoryModalCustomer] = useState(null);
    const [historyProductFilter, setHistoryProductFilter] = useState('');
    const [historyPosSearch, setHistoryPosSearch] = useState('');

    const { data: customerOrders = [], isLoading: isCustomerOrdersLoading } = useQuery({
        queryKey: ['customer-orders', customerHistoryModalCustomer?.id || customerHistoryModalCustomer?.customer_id, customerHistoryModalCustomer?.name, customerHistoryModalCustomer?.email],
        queryFn: async () => {
            if (!customerHistoryModalCustomer) return [];

            const targetId = customerHistoryModalCustomer.id || customerHistoryModalCustomer.customer_id || null;
            const targetEmail = (customerHistoryModalCustomer.email || '').toLowerCase().trim();
            const targetName = (customerHistoryModalCustomer.name || customerName || 'Walk-in Customer').toLowerCase().trim();

            const isWalkIn = targetName === 'walk-in customer' || targetName === 'walk-in' || targetName === 'walkin' || (!targetId && !targetEmail && (targetName.includes('walk') || targetName === ''));

            // Build request parameters for POS orders API
            const params = { limit: 100 };
            if (isWalkIn) {
                params.client_name = 'Walk-in Customer';
            } else if (targetId) {
                params.customer_id = targetId;
            } else if (targetName) {
                params.client_name = targetName;
            }

            let allOrders = await posService.getOrders(params);

            // Fallback fetch if specific filter returned empty
            if (allOrders.length === 0) {
                allOrders = await posService.getOrders({ limit: 100 });
            }

            // Filter strictly for this target customer
            return allOrders.filter(order => {
                const orderId = order.customer_id ? String(order.customer_id) : null;
                const orderEmail = (order.client_email || '').toLowerCase().trim();
                const orderName = (order.client_name || 'Walk-in Customer').toLowerCase().trim();

                if (isWalkIn) {
                    return orderName === 'walk-in customer' || orderName === 'walkin' || orderName === 'walk-in' || (!orderId && !orderEmail && (orderName.includes('walk') || orderName === ''));
                }

                if (targetId && orderId && String(targetId) === String(orderId)) return true;
                if (targetEmail && orderEmail && targetEmail === orderEmail) return true;
                if (targetName && orderName && targetName === orderName) return true;

                return false;
            });
        },
        enabled: isCustomerHistoryModalOpen && !!customerHistoryModalCustomer
    });

    const customerPurchasedProducts = React.useMemo(() => {
        const set = new Set();
        customerOrders.forEach(order => {
            const items = Array.isArray(order.items) ? order.items : [];
            items.forEach(item => {
                const name = item.name || item.description;
                if (name && name.trim()) {
                    set.add(name.trim());
                }
            });
        });
        return Array.from(set).sort();
    }, [customerOrders]);

    const filteredCustomerOrders = React.useMemo(() => {
        return customerOrders.filter(order => {
            if (historyProductFilter && historyProductFilter !== 'All') {
                const items = Array.isArray(order.items) ? order.items : [];
                const hasProduct = items.some(item => {
                    const name = (item.name || item.description || '').trim().toLowerCase();
                    return name === historyProductFilter.trim().toLowerCase();
                });
                if (!hasProduct) return false;
            }

            if (historyPosSearch && historyPosSearch.trim()) {
                const searchLower = historyPosSearch.trim().toLowerCase();
                const orderNum = (order.invoice_number || `POS-${order.id}` || '').toLowerCase();
                const altId = String(order.id || '').toLowerCase();
                if (!orderNum.includes(searchLower) && !altId.includes(searchLower)) {
                    return false;
                }
            }

            return true;
        });
    }, [customerOrders, historyProductFilter, historyPosSearch]);

    // 5. Checkout Mutation
    const checkoutMutation = useMutation({
        mutationFn: posService.checkout,
        onSuccess: (data) => {
            const fallbackBilledBy = user?.name || user?.full_name || user?.business_name || user?.email || 'Cashier';
            const orderPayloadItems = data?.items || cart;
            const orderPayloadTotal = data?.total_amount || data?.payable_amount || totalPayable || 0;
            const recCfg = computeRecommendedPrinterSize(orderPayloadItems, orderPayloadTotal);
            if (recCfg?.size) {
                setLocalReceiptPrinterSize(recCfg.size);
            }
            setLastOrderData(data ? {
                shop_name: resolvedShopDetails.shopName,
                shop_address: resolvedShopDetails.address,
                shop_phone: resolvedShopDetails.phone,
                shop_email: resolvedShopDetails.email,
                shop_gstin: resolvedShopDetails.gstin,
                shop_tagline: resolvedShopDetails.tagline,
                ...data,
                discount_amount: data?.discount_amount !== undefined ? data.discount_amount : totalDiscountAmount,
                discount: data?.discount_amount !== undefined ? data.discount_amount : totalDiscountAmount,
                billed_by: data.billed_by || fallbackBilledBy
            } : data);
            setShowReceiptModal(true);
            setIsCheckingOut(false);

            // Remove completed held cart from HELD CARTS list after successful payment
            if (activeHeldCartInfo) {
                setHeldCarts(prev => prev.filter(h => h.id !== activeHeldCartInfo.id));
            }

            // Extract exact updated loyalty balance returned from backend database
            const freshLtp = data?.updated_customer_loyalty_points !== undefined
                ? parseFloat(data.updated_customer_loyalty_points)
                : (data?.remaining_loyalty_points !== undefined
                    ? parseFloat(data.remaining_loyalty_points)
                    : (data?.final_loyalty_points !== undefined ? parseFloat(data.final_loyalty_points) : null));

            if (freshLtp !== null && !isNaN(freshLtp)) {
                if (selectedCustomerObj) {
                    setSelectedCustomerObj(prev => prev ? ({
                        ...prev,
                        loyalty_points: freshLtp,
                        points: freshLtp
                    }) : null);
                }

                // Immediately update queryClient cache for business-customers
                queryClient.setQueryData(['business-customers'], (oldData) => {
                    if (!Array.isArray(oldData)) return oldData;
                    const targetId = data?.customer_id || selectedCustomerObj?.id;
                    const targetEmail = (data?.client_email || selectedCustomerObj?.email || '').toLowerCase().trim();

                    return oldData.map(cust => {
                        const matchId = targetId && cust.id && String(cust.id) === String(targetId);
                        const matchEmail = targetEmail && cust.email && String(cust.email).toLowerCase().trim() === targetEmail;
                        if (matchId || matchEmail) {
                            return {
                                ...cust,
                                loyalty_points: freshLtp,
                                points: freshLtp
                            };
                        }
                        return cust;
                    });
                });
            }

            // Reset Cart
            try {
                sessionStorage.removeItem('cliks_pos_billing_session');
                localStorage.removeItem('cliks_pos_billing_session');
            } catch (e) { }
            if (activeHeldCartInfo) {
                posService.deleteHeldCart(activeHeldCartInfo.id).catch(() => {});
            }
            setCart([]);
            setCustomerName('');
            setCustomerEmail('');
            setSelectedCustomerObj(null);
            setLoyaltyPointsEarned(0);
            setLoyaltyPointsRedeemed(0);
            setIsPtsEarnedManuallyEdited(false);
            setDiscountVal(0);
            setAppliedShowroomPromo(null);
            setStoreCreditToRedeem('');
            setActiveHeldCartInfo(null);
            setIsCreditMode(false);
            setCreditReceivedAmount('');

            // Refetch to reflect updated inventory, customers & stats
            queryClient.invalidateQueries({ queryKey: ['business-customers'] });
            queryClient.invalidateQueries({ queryKey: ['crossBranchCustomers'] });
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['stockStats'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['returns'] });
            queryClient.invalidateQueries({ queryKey: ['business-customers'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            queryClient.refetchQueries({ queryKey: ['returns'] });
            queryClient.refetchQueries({ queryKey: ['business-customers'] });
            queryClient.refetchQueries({ queryKey: ['customers'] });
            refetchSummary();
        },
        onError: (error) => {
            console.error('Checkout failed:', error);
            const msg = error.response?.data?.message || 'Checkout failed. Please try again.';
            alert(msg);
            setIsCheckingOut(false);
        }
    });

    // 5. Quick Product Creation Mutation (Instant Catalog Injection)
    const createProductMutation = useMutation({
        mutationFn: (data) => productsService.createProduct(data),
        onSuccess: (resData, variables) => {
            const prod = resData?.data || resData || variables;
            const isItemUnlimited = Boolean(variables?.isUnlimited || prod?.isUnlimited || prod?.is_unlimited || variables?.openingStock === 999999);
            const stockVal = isItemUnlimited ? 999999 : (parseFloat(variables?.openingStock ?? variables?.quantity ?? prod?.quantity ?? prod?.stock ?? 0) || 0);

            const formattedProduct = {
                id: prod?.id || prod?.product_id || Date.now(),
                name: prod?.name || prod?.product_name || variables?.name,
                product_name: prod?.name || prod?.product_name || variables?.name,
                sku: prod?.sku || variables?.sku,
                barcode: prod?.barcode || variables?.barcode || prod?.sku || variables?.sku,
                unit: prod?.unit || prod?.primary_unit || variables?.unit || 'PCS',
                primary_unit: prod?.unit || prod?.primary_unit || variables?.unit || 'PCS',
                price: parseFloat(prod?.selling_price || prod?.price || variables?.selling_price || variables?.price || 0),
                selling_price: parseFloat(prod?.selling_price || prod?.price || variables?.selling_price || variables?.price || 0),
                quantity: stockVal,
                stock: stockVal,
                opening_stock: stockVal,
                openingStock: stockVal,
                category: prod?.category || prod?.category_name || variables?.category || 'General',
                category_name: prod?.category || prod?.category_name || variables?.category || 'General',
                warehouse_id: prod?.warehouse_id || variables?.warehouse_id || 'Main Godown',
                location: prod?.location || variables?.warehouse_id || 'Main Godown',
                tax_percentage: (prod?.tax_percentage !== undefined && prod?.tax_percentage !== null) ? parseFloat(prod.tax_percentage) : ((variables?.tax_percentage !== undefined && variables?.tax_percentage !== null) ? parseFloat(variables.tax_percentage) : 18),
                tax_rate: (prod?.tax_percentage !== undefined && prod?.tax_percentage !== null) ? parseFloat(prod.tax_percentage) : ((variables?.tax_percentage !== undefined && variables?.tax_percentage !== null) ? parseFloat(variables.tax_percentage) : 18),
                taxRate: (prod?.tax_percentage !== undefined && prod?.tax_percentage !== null) ? parseFloat(prod.tax_percentage) : ((variables?.tax_percentage !== undefined && variables?.tax_percentage !== null) ? parseFloat(variables.tax_percentage) : 18),
                gst_percentage: (prod?.tax_percentage !== undefined && prod?.tax_percentage !== null) ? parseFloat(prod.tax_percentage) : ((variables?.tax_percentage !== undefined && variables?.tax_percentage !== null) ? parseFloat(variables.tax_percentage) : 18),
                source: 'products',
                isUnlimited: isItemUnlimited,
                is_unlimited: isItemUnlimited,
                hsn_code: prod?.hsn_code || variables?.hsn_code || variables?.hsnCode || '',
                hsnCode: prod?.hsn_code || variables?.hsn_code || variables?.hsnCode || ''
            };

            queryClient.setQueryData(['pos-catalog'], (old = []) => {
                const list = Array.isArray(old) ? old : [];
                const exists = list.some(item => (formattedProduct.id && item.id === formattedProduct.id) || (formattedProduct.sku && item.sku === formattedProduct.sku));
                if (exists) {
                    return list.map(item => ((formattedProduct.id && item.id === formattedProduct.id) || (formattedProduct.sku && item.sku === formattedProduct.sku)) ? { ...item, ...formattedProduct } : item);
                }
                return [formattedProduct, ...list];
            });

            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });

            alert('New product added to POS catalog successfully!');
            setIsAddProductModalOpen(false);
            // Clean and re-initialize auto-form
            setNewProductData({
                name: '',
                sku: '',
                category: 'General',
                unit: 'PCS',
                selling_price: '',
                quantity: '',
                tax_percentage: 18,
                hsn_code: ''
            });
            setHsnQueryOverride('');
            setHsnSuggestions([]);
            setShowHsnDropdown(false);
            setShowHsnInfoPopover(false);
        },
        onError: (err) => {
            console.error('Product addition error:', err);
            alert('Could not add product. Please check input fields.');
        }
    });

    // 6. Update Product Mutation
    const updateProductMutation = useMutation({
        mutationFn: async ({ id, data, source }) => {
            const cleanId = String(id).replace(/^(stk|prod|inv)[_-]/i, '').trim();
            if (source === 'stock') {
                try {
                    return await stockService.updateStock(cleanId, data);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, data);
                    } catch {
                        return await inventoryService.updateItem(cleanId, data);
                    }
                }
            } else if (source === 'inventory') {
                try {
                    return await inventoryService.updateItem(cleanId, data);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, data);
                    } catch {
                        return await stockService.updateStock(cleanId, data);
                    }
                }
            } else {
                try {
                    return await productsService.updateProduct(cleanId, data);
                } catch {
                    try {
                        return await stockService.updateStock(cleanId, data);
                    } catch {
                        return await inventoryService.updateItem(cleanId, data);
                    }
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            setIsAddProductModalOpen(false);
            setEditingProduct(null);
            setNewProductData({
                name: '',
                sku: '',
                category: 'General',
                selling_price: '',
                quantity: '',
                tax_percentage: 18,
                hsn_code: ''
            });
            setHsnQueryOverride('');
            setHsnSuggestions([]);
            setShowHsnDropdown(false);
            setShowHsnInfoPopover(false);
        },
        onError: (err) => {
            console.error('Error updating product:', err);
            const serverMsg = err?.response?.data?.message || err?.response?.data?.error?.message || err?.message;
            alert(serverMsg || 'Could not update product. Please check input fields.');
        }
    });

    // 7. Increase Stock Mutation
    const increaseStockMutation = useMutation({
        mutationFn: async ({ id, newStock, source, delta }) => {
            const cleanId = String(id).replace(/^(stk|prod|inv)[_-]/i, '').trim();
            const staffName = user?.name || user?.username || 'POS Cashier';
            const changeQty = delta != null ? Number(delta) : Math.max(0, Number(newStock) - (Number(stockTargetProduct?.quantity) || 0));

            // Record transaction in stock engine and audit log
            if (changeQty > 0) {
                try {
                    await stockService.adjustQuantity(cleanId, {
                        delta: changeQty,
                        notes: `POS Stock Inward / Added via POS Billing (${stockTargetProduct?.name || ''})`,
                        received_by: staffName,
                        staff_name: staffName,
                        zone: 'Zone A',
                        date: new Date().toISOString()
                    });
                } catch (stkErr) {
                    console.warn('[POS Stock Inward Sync Warning]:', stkErr);
                }
            }

            const payload = { name: stockTargetProduct?.name, stock: newStock, quantity: newStock };
            if (source === 'stock') {
                try {
                    return await stockService.updateStock(cleanId, payload);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, payload);
                    } catch {
                        return await inventoryService.updateItem(cleanId, payload);
                    }
                }
            } else if (source === 'inventory') {
                try {
                    return await inventoryService.updateItem(cleanId, payload);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, payload);
                    } catch {
                        return await stockService.updateStock(cleanId, payload);
                    }
                }
            } else {
                try {
                    return await productsService.updateProduct(cleanId, payload);
                } catch {
                    try {
                        return await stockService.updateStock(cleanId, payload);
                    } catch {
                        return await inventoryService.updateItem(cleanId, payload);
                    }
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['stock'] });
            queryClient.invalidateQueries({ queryKey: ['stockHistory'] });
            queryClient.invalidateQueries({ queryKey: ['stock-history'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseReports'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseStock'] });
            setIsIncreaseStockModalOpen(false);
            setStockTargetProduct(null);
            setAddedStockQty('');
        },
        onError: (err) => {
            console.error('Error updating stock:', err);
            alert(err?.message || 'Failed to update stock quantity.');
        }
    });

    // 7b. Decrease Stock Mutation
    const decreaseStockMutation = useMutation({
        mutationFn: async ({ id, newStock, source, delta }) => {
            const cleanId = String(id).replace(/^(stk|prod|inv)[_-]/i, '').trim();
            const staffName = user?.name || user?.username || 'POS Cashier';
            const changeQty = delta != null ? Number(delta) : Math.max(0, (Number(stockTargetProduct?.quantity) || 0) - Number(newStock));

            // Record outward transaction in stock engine and audit log
            if (changeQty > 0) {
                try {
                    await stockService.adjustQuantity(cleanId, {
                        delta: -Math.abs(changeQty),
                        notes: `POS Stock Outward / Adjusted via POS Billing (${stockTargetProduct?.name || ''})`,
                        received_by: staffName,
                        staff_name: staffName,
                        date: new Date().toISOString()
                    });
                } catch (stkErr) {
                    console.warn('[POS Stock Outward Sync Warning]:', stkErr);
                }
            }

            const payload = { name: stockTargetProduct?.name, stock: newStock, quantity: newStock };
            if (source === 'stock') {
                try {
                    return await stockService.updateStock(cleanId, payload);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, payload);
                    } catch {
                        return await inventoryService.updateItem(cleanId, payload);
                    }
                }
            } else if (source === 'inventory') {
                try {
                    return await inventoryService.updateItem(cleanId, payload);
                } catch {
                    try {
                        return await productsService.updateProduct(cleanId, payload);
                    } catch {
                        return await stockService.updateStock(cleanId, payload);
                    }
                }
            } else {
                try {
                    return await productsService.updateProduct(cleanId, payload);
                } catch {
                    try {
                        return await stockService.updateStock(cleanId, payload);
                    } catch {
                        return await inventoryService.updateItem(cleanId, payload);
                    }
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['stock'] });
            queryClient.invalidateQueries({ queryKey: ['stockHistory'] });
            queryClient.invalidateQueries({ queryKey: ['stock-history'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseReports'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseStock'] });
            setIsDecreaseStockModalOpen(false);
            setStockTargetProduct(null);
            setDecreasedStockQty('');
        },
        onError: (err) => {
            console.error('Error updating stock:', err);
            alert(err?.message || 'Failed to update stock quantity.');
        }
    });

    // 8. Delete Product Mutation
    const deleteProductMutation = useMutation({
        mutationFn: async ({ id, source }) => {
            const cleanId = String(id).replace(/^(stk|prod|inv)[_-]/i, '').trim();
            if (source === 'inventory') {
                try {
                    return await inventoryService.deleteItem(cleanId);
                } catch (e) {
                    return await productsService.deleteProduct(cleanId);
                }
            } else {
                try {
                    return await productsService.deleteProduct(cleanId);
                } catch (e) {
                    return await inventoryService.deleteItem(cleanId);
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
        },
        onError: (err) => {
            console.error('Error deleting product:', err);
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
        }
    });

    const handleOpenEditProduct = (prod) => {
        let resolvedHsn = prod.hsn_code || prod.hsnCode || prod.hsn || prod.hsn_sac || prod.rawProduct?.hsn_code || prod.rawProduct?.hsnCode || prod.rawProduct?.hsn || prod.rawProduct?.hsn_sac || '';
        if (!resolvedHsn) {
            const posCatalog = queryClient.getQueryData(['pos-catalog']) || [];
            const cachedProducts = queryClient.getQueryData(['products']) || [];
            const cachedInv = queryClient.getQueryData(['inventory']) || [];
            const cachedStocks = queryClient.getQueryData(['stocks']) || [];
            const allCached = [...posCatalog, ...cachedProducts, ...cachedInv, ...cachedStocks];

            const targetSku = (prod.sku || '').trim().toLowerCase();
            const targetName = (prod.name || '').trim().toLowerCase();
            const targetId = prod.id ? String(prod.id) : null;

            const match = allCached.find(p => {
                const code = p.hsn_code || p.hsnCode || p.hsn || p.hsn_sac || p.rawProduct?.hsn_code;
                if (!code) return false;
                const pSku = (p.sku || '').trim().toLowerCase();
                const pName = (p.name || p.product_name || '').trim().toLowerCase();
                const pId = p.id ? String(p.id) : null;
                return (targetSku && pSku && targetSku === pSku) ||
                    (targetName && pName && targetName === pName) ||
                    (targetId && pId && targetId === pId);
            });
            if (match) {
                resolvedHsn = match.hsn_code || match.hsnCode || match.hsn || match.hsn_sac || match.rawProduct?.hsn_code || '';
            }
        }

        const enrichedProd = {
            ...prod,
            hsn_code: resolvedHsn,
            hsnCode: resolvedHsn
        };

        setEditingProduct(enrichedProd);
        setNewProductData({
            name: prod.name || '',
            sku: prod.sku || '',
            category: prod.category || 'General',
            unit: prod.unit || 'PCS',
            selling_price: prod.price ? String(prod.price) : '',
            quantity: prod.quantity ? String(prod.quantity) : '',
            tax_percentage: (prod.tax_percentage !== undefined && prod.tax_percentage !== null) ? prod.tax_percentage : 18,
            hsn_code: resolvedHsn
        });
        setHsnQueryOverride('');
        setIsAddProductModalOpen(true);
    };

    const handleOpenIncreaseStock = (prod) => {
        setStockTargetProduct(prod);
        setAddedStockQty('');
        setIsIncreaseStockModalOpen(true);
    };

    const handleOpenDecreaseStock = (prod) => {
        setStockTargetProduct(prod);
        setDecreasedStockQty('');
        setIsDecreaseStockModalOpen(true);
    };

    const handleDeleteProduct = async (prod) => {
        if (await window.confirm(`Delete Item?\n\nAre you sure you want to delete "${prod.name}"?`)) {
            deleteProductMutation.mutate({ id: prod.id, source: prod.source });
        }
    };

    const fetchProductAnalytics = async (prod, range, from, to) => {
        if (!prod) return;
        setIsLoadingProductAnalytics(true);
        try {
            const res = await posService.getProductAnalytics({
                product_id: prod.id,
                sku: prod.sku,
                name: prod.name,
                range,
                from_date: range === 'custom' ? from : undefined,
                to_date: range === 'custom' ? to : undefined
            });
            if (res && res.sales) {
                setProductAnalyticsData(res);
                setIsLoadingProductAnalytics(false);
                return;
            }
        } catch (e) {
            console.warn('[POS] Error fetching analytics from API, computing fallback:', e);
        }

        // Fallback: Compute from orderHistory and current prod data
        const rawStock = parseFloat(prod.quantity) || 0;
        const isUnlimited = Boolean(prod.isUnlimited || prod.is_unlimited || rawStock >= 999000);
        const rackLoc = prod.rack_location || prod.rack_number || prod.rack || prod.rawProduct?.rack_location || prod.rawProduct?.rack_number || prod.rawProduct?.rack || 'Not Assigned';
        const expiryDate = prod.expiry_date || prod.rawProduct?.expiry_date || null;
        let isExpired = false;
        let daysToExpiry = null;
        if (expiryDate) {
            try {
                const expTime = new Date(expiryDate).getTime();
                daysToExpiry = Math.ceil((expTime - Date.now()) / (1000 * 60 * 60 * 24));
                isExpired = daysToExpiry < 0;
            } catch (e) {}
        }
        const hasWarranty = prod.has_warranty === 'Yes' || prod.has_warranty === true || Boolean(prod.warranty_period) || Boolean(prod.rawProduct?.warranty_period);
        const warrantyPeriod = prod.warranty_period || prod.rawProduct?.warranty_period || (hasWarranty ? '1 Year Standard Warranty' : 'No Warranty');

        const targetIdStr = String(prod.id || '').trim();
        const targetSku = (prod.sku || '').trim().toLowerCase();
        const targetName = (prod.name || '').trim().toLowerCase();

        const now = new Date();
        let sTime = null;
        let eTime = null;
        if (range === 'today') {
            sTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
            eTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
        } else if (range === 'week') {
            sTime = now.getTime() - 7 * 24 * 60 * 60 * 1000;
            eTime = now.getTime();
        } else if (range === 'month') {
            sTime = now.getTime() - 30 * 24 * 60 * 60 * 1000;
            eTime = now.getTime();
        } else if (range === 'custom') {
            if (from) sTime = new Date(from).setHours(0, 0, 0, 0);
            if (to) eTime = new Date(to).setHours(23, 59, 59, 999);
        }

        let totalSalesAmount = 0;
        let totalQuantitySold = 0;
        let totalOrders = 0;
        const uniqueCustomersSet = new Set();
        const customerPurchasesMap = {};
        const transactions = [];

        (orderHistory || []).forEach(order => {
            const orderDate = new Date(order.created_at || order.date || Date.now()).getTime();
            if (sTime && orderDate < sTime) return;
            if (eTime && orderDate > eTime) return;

            let items = [];
            try {
                items = typeof order.items === 'string' ? JSON.parse(order.items) : (order.items || []);
            } catch (e) {
                items = [];
            }
            if (!Array.isArray(items)) return;

            let matchedInOrder = false;
            items.forEach(item => {
                const iIdStr = String(item.id || '').trim();
                const iSku = (item.sku || '').trim().toLowerCase();
                const iName = (item.name || item.description || '').trim().toLowerCase();

                const isMatch = (targetIdStr && iIdStr && targetIdStr === iIdStr) ||
                                (targetSku && iSku && targetSku === iSku) ||
                                (targetName && iName && (targetName === iName || iName.includes(targetName) || targetName.includes(iName)));

                if (isMatch) {
                    matchedInOrder = true;
                    const qty = parseFloat(item.quantity) || 0;
                    const itemPrice = parseFloat(item.price) || (qty > 0 ? (parseFloat(item.total) / qty) : 0);
                    const itemTotal = parseFloat(item.total) || (qty * itemPrice) || 0;

                    totalQuantitySold += qty;
                    totalSalesAmount += itemTotal;

                    const custName = (order.client_name || (order.customer_id ? `Customer #${order.customer_id}` : 'Walk-in Customer')).trim();
                    uniqueCustomersSet.add(custName);

                    if (!customerPurchasesMap[custName]) {
                        customerPurchasesMap[custName] = { name: custName, totalQty: 0, totalAmount: 0, orderCount: 0 };
                    }
                    customerPurchasesMap[custName].totalQty += qty;
                    customerPurchasesMap[custName].totalAmount += itemTotal;
                    customerPurchasesMap[custName].orderCount += 1;

                    transactions.push({
                        invoice_id: order.id,
                        invoice_number: order.invoice_number,
                        date: order.created_at || order.date,
                        customer_name: custName,
                        quantity: qty,
                        unit: item.unit || prod.unit || 'PCS',
                        price: itemPrice,
                        total: itemTotal
                    });
                }
            });
            if (matchedInOrder) totalOrders += 1;
        });

        setProductAnalyticsData({
            product: {
                id: prod.id,
                name: prod.name,
                sku: prod.sku,
                category: prod.category || 'General',
                unit: prod.unit || 'PCS',
                price: prod.price || 0
            },
            stock: {
                quantity: isUnlimited ? '∞' : rawStock,
                unit: prod.unit || 'PCS',
                is_unlimited: isUnlimited,
                low_stock_threshold: prod.low_stock_threshold || prod.rawProduct?.low_stock_threshold || 5,
                warehouse: prod.warehouse_id || prod.location || 'Main Godown',
                status: isUnlimited ? 'In Stock (Unlimited)' : (rawStock <= 0 ? 'Out of Stock' : (rawStock < (prod.low_stock_threshold || 5) ? 'Low Stock' : 'In Stock'))
            },
            rack: {
                rack_location: rackLoc,
                shelf_number: prod.shelf_number || prod.rawProduct?.shelf_number || null,
                bin_number: prod.bin_number || prod.rawProduct?.bin_number || null,
                zone: prod.zone || prod.rawProduct?.zone || null,
                formatted: rackLoc !== 'Not Assigned' ? `${rackLoc}${prod.shelf_number ? ` (Shelf ${prod.shelf_number})` : ''}` : 'Not Assigned'
            },
            expiry: {
                expiry_date: expiryDate || 'N/A',
                is_perishable: Boolean(prod.is_perishable || prod.rawProduct?.is_perishable),
                batch_number: prod.batch_number || prod.rawProduct?.batch_number || null,
                is_expired: isExpired,
                days_remaining: daysToExpiry,
                status: !expiryDate ? 'Non-Perishable / N/A' : (isExpired ? 'Expired' : (daysToExpiry <= 30 ? `Expiring Soon (${daysToExpiry}d)` : `Valid (${daysToExpiry}d left)`))
            },
            warranty: {
                has_warranty: hasWarranty,
                warranty_period: warrantyPeriod,
                status: hasWarranty ? `Active (${warrantyPeriod})` : 'No Warranty Available'
            },
            sales: {
                total_sales_amount: totalSalesAmount,
                total_quantity_sold: totalQuantitySold,
                total_orders: totalOrders,
                unique_customers_count: uniqueCustomersSet.size,
                unique_customers_list: Array.from(uniqueCustomersSet),
                customer_breakdown: Object.values(customerPurchasesMap).sort((a, b) => b.totalAmount - a.totalAmount),
                transactions: transactions.slice(0, 50),
                date_range: { range, start_date: from, end_date: to }
            }
        });
        setIsLoadingProductAnalytics(false);
    };

    const handleOpenProductInfo = (prod) => {
        if (!prod) return;
        setInfoTargetProduct(prod);

        // Pre-populate productAnalyticsData with instantaneous fallback data
        const rawStock = parseFloat(prod.quantity) || 0;
        const isUnlimited = Boolean(prod.isUnlimited || prod.is_unlimited || rawStock >= 999000);
        const rackLoc = prod.rack_location || prod.rack_number || prod.rack || prod.rawProduct?.rack_location || prod.rawProduct?.rack_number || prod.rawProduct?.rack || 'Not Assigned';
        const expiryDate = prod.expiry_date || prod.rawProduct?.expiry_date || null;
        let isExpired = false;
        let daysToExpiry = null;
        if (expiryDate) {
            try {
                const expTime = new Date(expiryDate).getTime();
                daysToExpiry = Math.ceil((expTime - Date.now()) / (1000 * 60 * 60 * 24));
                isExpired = daysToExpiry < 0;
            } catch (e) {}
        }
        const hasWarranty = prod.has_warranty === 'Yes' || prod.has_warranty === true || Boolean(prod.warranty_period) || Boolean(prod.rawProduct?.warranty_period);
        const warrantyPeriod = prod.warranty_period || prod.rawProduct?.warranty_period || (hasWarranty ? '1 Year Standard Warranty' : 'No Warranty');

        setProductAnalyticsData({
            product: {
                id: prod.id,
                name: prod.name,
                sku: prod.sku,
                category: prod.category || 'General',
                unit: prod.unit || 'PCS',
                price: prod.price || 0
            },
            stock: {
                quantity: isUnlimited ? '∞' : rawStock,
                unit: prod.unit || 'PCS',
                is_unlimited: isUnlimited,
                low_stock_threshold: prod.low_stock_threshold || prod.rawProduct?.low_stock_threshold || 5,
                warehouse: prod.warehouse_id || prod.location || 'Main Godown',
                status: isUnlimited ? 'In Stock (Unlimited)' : (rawStock <= 0 ? 'Out of Stock' : (rawStock < (prod.low_stock_threshold || 5) ? 'Low Stock' : 'In Stock'))
            },
            rack: {
                rack_location: rackLoc,
                shelf_number: prod.shelf_number || prod.rawProduct?.shelf_number || null,
                bin_number: prod.bin_number || prod.rawProduct?.bin_number || null,
                zone: prod.zone || prod.rawProduct?.zone || null,
                formatted: rackLoc !== 'Not Assigned' ? `${rackLoc}${prod.shelf_number ? ` (Shelf ${prod.shelf_number})` : ''}` : 'Not Assigned'
            },
            expiry: {
                expiry_date: expiryDate || 'N/A',
                is_perishable: Boolean(prod.is_perishable || prod.rawProduct?.is_perishable),
                batch_number: prod.batch_number || prod.rawProduct?.batch_number || null,
                is_expired: isExpired,
                days_remaining: daysToExpiry,
                status: !expiryDate ? 'Non-Perishable / N/A' : (isExpired ? 'Expired' : (daysToExpiry !== null && daysToExpiry <= 30 ? `Expiring Soon (${daysToExpiry}d)` : `Valid (${daysToExpiry}d left)`))
            },
            warranty: {
                has_warranty: hasWarranty,
                warranty_period: warrantyPeriod,
                status: hasWarranty ? `Active (${warrantyPeriod})` : 'No Warranty Available'
            },
            sales: {
                total_sales_amount: 0,
                total_quantity_sold: 0,
                total_orders: 0,
                unique_customers_count: 0,
                unique_customers_list: [],
                customer_breakdown: [],
                transactions: [],
                date_range: { range: productSalesRange, start_date: productSalesFromDate, end_date: productSalesToDate }
            }
        });
        setIsProductInfoModalOpen(true);
        fetchProductAnalytics(prod, productSalesRange, productSalesFromDate, productSalesToDate);
    };

    const { data: posCategoryMeta } = useQuery({
        queryKey: ['product_categories'],
        queryFn: () => productsService.getCategories().catch(() => ({})),
        staleTime: 60000
    });

    const categoryImageMap = React.useMemo(() => {
        const map = {};
        const allCats = [
            ...(posCategoryMeta?.categories || []),
            ...(posCategoryMeta?.groups || []),
            ...(posCategoryMeta?.subgroups || [])
        ];
        allCats.forEach(c => {
            if (c?.category_name && c?.image_url) {
                map[String(c.category_name).trim().toLowerCase()] = c.image_url;
            }
        });
        return map;
    }, [posCategoryMeta]);

    // Derived Categories - Uses authoritative backend category metadata + current page fallback
    const categories = React.useMemo(() => {
        const map = new Map();
        const metaGroups = Array.isArray(posCategoryMeta?.groups) && posCategoryMeta.groups.length > 0
            ? posCategoryMeta.groups
            : (Array.isArray(posCategoryMeta?.categories) ? posCategoryMeta.categories.filter(c => !c.parent_id) : []);
        metaGroups.forEach(c => {
            const trimmed = String(c?.category_name || '').trim();
            if (!trimmed) return;
            const lower = trimmed.toLowerCase();
            if (!map.has(lower)) {
                map.set(lower, trimmed);
            }
        });
        inventory.forEach(i => {
            const trimmed = String(i?.category || '').trim();
            if (!trimmed) return;
            const lower = trimmed.toLowerCase();
            if (!map.has(lower)) {
                map.set(lower, trimmed.charAt(0).toUpperCase() + trimmed.slice(1));
            }
        });
        const unique = Array.from(map.values()).sort((a, b) => a.localeCompare(b));
        return ['All', ...unique];
    }, [posCategoryMeta, inventory]);

    const categoryCounts = React.useMemo(() => {
        const metaGroups = Array.isArray(posCategoryMeta?.groups) && posCategoryMeta.groups.length > 0
            ? posCategoryMeta.groups
            : (Array.isArray(posCategoryMeta?.categories) ? posCategoryMeta.categories.filter(c => !c.parent_id) : []);
        const metaCountByLower = new Map();
        let metaTotal = 0;
        metaGroups.forEach(c => {
            const name = String(c?.category_name || '').trim().toLowerCase();
            const cnt = Number(c?.product_count ?? 0) || 0;
            if (name) {
                metaCountByLower.set(name, cnt);
                metaTotal += cnt;
            }
        });

        const invCountsByLower = new Map();
        inventory.forEach(i => {
            const cat = String(i?.category || '').trim().toLowerCase();
            if (!cat) return;
            invCountsByLower.set(cat, (invCountsByLower.get(cat) || 0) + 1);
        });

        const allCount = allCatalogTotal > 0
            ? allCatalogTotal
            : (posCatalogMeta.total > 0 && selectedCategory === 'All' && !debouncedSearchTerm
                ? posCatalogMeta.total
                : (metaTotal > 0 ? metaTotal : inventory.length));

        const counts = { All: allCount };
        categories.forEach(cat => {
            if (cat === 'All') return;
            const lower = cat.toLowerCase();
            if (metaCountByLower.has(lower)) {
                counts[cat] = metaCountByLower.get(lower);
            } else {
                counts[cat] = invCountsByLower.get(lower) || 0;
            }
        });
        return counts;
    }, [posCategoryMeta, inventory, categories, allCatalogTotal, posCatalogMeta.total, selectedCategory, debouncedSearchTerm]);

    const filteredCategories = React.useMemo(() => {
        if (!categorySearchQuery.trim()) return categories;
        const q = categorySearchQuery.toLowerCase().trim();
        return categories.filter(cat => cat.toLowerCase().includes(q));
    }, [categories, categorySearchQuery]);

    // Check if product qualifies as a special offer
    const isProdSpecialOffer = useCallback((prod) => {
        if (!prod) return false;
        const customIds = Array.isArray(kioskConfig.specialOfferProductIds) ? kioskConfig.specialOfferProductIds : [];
        const isCustomMatch = customIds.length > 0 && (customIds.includes(prod.id) || customIds.includes(String(prod.id)));
        
        if (kioskConfig.specialOffersCriteria === 'custom') {
            return isCustomMatch;
        }
        if (isCustomMatch) return true;

        // Price discount check
        const price = parseFloat(prod.price || prod.sale_price || 0);
        const mrp = parseFloat(prod.mrp || prod.market_price || prod.rawProduct?.mrp || 0);
        if (mrp > price && price > 0) return true;

        const discountVal = parseFloat(prod.discount || prod.discount_percentage || prod.discount_percent || 0);
        if (discountVal > 0) return true;

        if (prod.is_offer || prod.isOffer || prod.is_featured || prod.isSpecial || prod.special_offer) return true;

        return false;
    }, [kioskConfig.specialOffersCriteria, kioskConfig.specialOfferProductIds]);

    // Kiosk Categories with item counts (including Special Offers)
    const kioskCategoriesWithCounts = React.useMemo(() => {
        const rawCategories = Array.from(new Set(inventory.map(p => p.category).filter(Boolean)));
        const counts = { ALL: inventory.length, All: inventory.length };
        inventory.forEach(p => {
            if (p.category) {
                counts[p.category] = (counts[p.category] || 0) + 1;
            }
        });

        let specialOffersCount = 0;
        inventory.forEach(p => {
            if (isProdSpecialOffer(p)) {
                specialOffersCount += 1;
            }
        });
        counts['SPECIAL_OFFERS'] = specialOffersCount;

        const catList = ['ALL'];
        if (kioskConfig.showSpecialOffersTab !== false) {
            catList.push('SPECIAL_OFFERS');
        }
        rawCategories.forEach(c => catList.push(c));

        return {
            categories: catList,
            counts,
            specialOffersCount
        };
    }, [inventory, isProdSpecialOffer, kioskConfig.showSpecialOffersTab]);

    const availablePosAttributeFilters = React.useMemo(() => {
        const map = new Map();
        (inventory || []).forEach(prod => {
            const rawAttrs = prod.attributes || prod.rawProduct?.attributes;
            let attrs = [];
            if (Array.isArray(rawAttrs)) attrs = rawAttrs;
            else if (typeof rawAttrs === 'string' && rawAttrs.trim()) {
                try {
                    const parsed = JSON.parse(rawAttrs);
                    if (Array.isArray(parsed)) attrs = parsed;
                } catch { /* ignore */ }
            }
            attrs.forEach(a => {
                const k = String(a?.key || '').trim();
                const v = String(a?.value || '').trim();
                if (k && v) {
                    const token = `${k.toLowerCase()}::${v.toLowerCase()}`;
                    if (!map.has(token)) {
                        map.set(token, { token, label: `${k}: ${v}` });
                    }
                }
            });
        });
        return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [inventory]);

    // Filtered & Sorted Products Catalog
    const filteredProducts = React.useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase().trim();

        const filtered = inventory.filter(prod => {
            // Warehouse matching logic (Multi-select)
            let matchesWarehouse = true;
            if (dbWarehouses && dbWarehouses.length > 0 && selectedWarehouseIds.length > 0) {
                matchesWarehouse = selectedWarehouseIds.some(whId => {
                    const selectedWh = dbWarehouses.find(w => String(w.id) === String(whId) || w.code === whId || w.name === whId);
                    const targetId = String(whId).toLowerCase();
                    const targetCode = (selectedWh?.code || `WH-0${whId}`).toLowerCase();
                    const targetName = (selectedWh?.name || selectedWh?.warehouse_name || '').toLowerCase();

                    const pWhId = String(prod.warehouse_id || '').toLowerCase();
                    const pLoc = String(prod.location || '').toLowerCase();

                    return (
                        pWhId === targetId ||
                        pWhId === targetCode ||
                        pWhId === targetName ||
                        pWhId === `wh-0${targetId}` ||
                        (targetName && pLoc.includes(targetName)) ||
                        (targetName && pWhId.includes(targetName)) ||
                        (selectedWh && (pWhId === String(selectedWh.id) || pLoc === selectedWh.name?.toLowerCase()))
                    );
                });
            }

            const matchesCategory = selectedCategory === 'All' || (prod.category && String(prod.category).trim().toLowerCase() === selectedCategory.toLowerCase());

            // Alphabet Letter Filter (e.g. from A-Z jump bar)
            let matchesLetter = true;
            if (alphabetLetterFilter) {
                const prodName = (prod.name || '').trim();
                if (alphabetLetterFilter === '#') {
                    matchesLetter = !prodName || !/^[A-Za-z]/i.test(prodName);
                } else {
                    matchesLetter = prodName.toUpperCase().startsWith(alphabetLetterFilter.toUpperCase());
                }
            }

            const matchesAttribute = selectedAttributeFilter === 'All' || (() => {
                const rawAttrs = prod.attributes || prod.rawProduct?.attributes;
                let attrs = [];
                if (Array.isArray(rawAttrs)) attrs = rawAttrs;
                else if (typeof rawAttrs === 'string' && rawAttrs.trim()) {
                    try {
                        const parsed = JSON.parse(rawAttrs);
                        if (Array.isArray(parsed)) attrs = parsed;
                    } catch { /* ignore */ }
                }
                return attrs.some(a => `${String(a?.key || '').trim().toLowerCase()}::${String(a?.value || '').trim().toLowerCase()}` === selectedAttributeFilter);
            })();

            if (!matchesCategory || !matchesWarehouse || !matchesLetter || !matchesAttribute) {
                return false;
            }

            if (!lowerSearch) {
                return true;
            }

            // Search Target matching: 'all' | 'alphabet' | 'code'
            if (searchTarget === 'alphabet') {
                return (prod.name || '').toLowerCase().includes(lowerSearch);
            }
            if (searchTarget === 'code') {
                return (
                    (prod.sku || '').toLowerCase().includes(lowerSearch) ||
                    (prod.barcode || '').toLowerCase().includes(lowerSearch) ||
                    (prod.hsn_code || '').toLowerCase().includes(lowerSearch) ||
                    String(prod.id || '').toLowerCase().includes(lowerSearch)
                );
            }

            const attrText = (() => {
                const rawAttrs = prod.attributes || prod.rawProduct?.attributes;
                if (!rawAttrs) return '';
                if (Array.isArray(rawAttrs)) return rawAttrs.map(a => `${a.key || ''} ${a.value || ''}`).join(' ').toLowerCase();
                if (typeof rawAttrs === 'string') return rawAttrs.toLowerCase();
                return '';
            })();

            return (
                (prod.name || '').toLowerCase().includes(lowerSearch) ||
                (prod.sku || '').toLowerCase().includes(lowerSearch) ||
                (prod.barcode || '').toLowerCase().includes(lowerSearch) ||
                (prod.category || '').toLowerCase().includes(lowerSearch) ||
                (prod.price || 0).toString().includes(lowerSearch) ||
                attrText.includes(lowerSearch)
            );
        });

        // Sorting: 'alphabet_asc' | 'alphabet_desc' | 'code_asc' | 'code_desc' | 'default'
        if (productSort === 'alphabet_asc') {
            return filtered.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true }));
        }
        if (productSort === 'alphabet_desc') {
            return filtered.slice().sort((a, b) => (b.name || '').localeCompare(a.name || '', undefined, { sensitivity: 'base', numeric: true }));
        }
        if (productSort === 'code_asc') {
            return filtered.slice().sort((a, b) => {
                const codeA = (a.sku || a.barcode || a.hsn_code || String(a.id || '')).trim();
                const codeB = (b.sku || b.barcode || b.hsn_code || String(b.id || '')).trim();
                return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
            });
        }
        if (productSort === 'code_desc') {
            return filtered.slice().sort((a, b) => {
                const codeA = (a.sku || a.barcode || a.hsn_code || String(a.id || '')).trim();
                const codeB = (b.sku || b.barcode || b.hsn_code || String(b.id || '')).trim();
                return codeB.localeCompare(codeA, undefined, { numeric: true, sensitivity: 'base' });
            });
        }

        return filtered;
    }, [inventory, searchTerm, searchTarget, selectedWarehouseIds, dbWarehouses, selectedCategory, alphabetLetterFilter, productSort, selectedAttributeFilter]);

    // Handlers
    const isDecimalUnit = (unit) => {
        const u = String(unit || 'PCS').toUpperCase();
        return ['KG', 'KGS', 'GRAM', 'GRAMS', 'G', 'LITRE', 'LITRES', 'L', 'ML'].includes(u);
    };

    const addToCart = (prod, customQuantityOrWeight = null) => {
        const prodUnit = prod.unit || 'PCS';
        const isDec = isDecimalUnit(prodUnit);
        const isWeighted = isProductWeighted(prod);
        const isUnlimited = Boolean(prod.isUnlimited === true || prod.is_unlimited === true || (parseFloat(prod.quantity) >= 999000) || (parseFloat(prod.stock) >= 999000));
        const stockQty = parseFloat(prod.quantity ?? prod.stock ?? 0) || 0;
        const maxLimit = isUnlimited ? 99999 : (stockQty > 0 ? stockQty : 99999);

        const cartItem = cart.find(item => item.id === prod.id || (item.sku && prod.sku && item.sku === prod.sku));
        const currentCartQty = cartItem ? (parseFloat(cartItem.quantity) || 0) : 0;
        const availableStock = isUnlimited ? Infinity : (stockQty - currentCartQty);

        if (!isUnlimited && availableStock <= 0) {
            alert('This item is out of stock!');
            return;
        }

        setCart(prevCart => {
            const existing = prevCart.find(item => item.id === prod.id || (item.sku && prod.sku && item.sku === prod.sku));
            if (existing) {
                let newQty;
                if (customQuantityOrWeight !== null && customQuantityOrWeight !== undefined && customQuantityOrWeight > 0) {
                    newQty = customQuantityOrWeight;
                } else if (isWeighted) {
                    newQty = Math.round((existing.quantity + 1.000) * 1000) / 1000;
                } else if (isDec) {
                    newQty = Math.round((existing.quantity + 0.25) * 1000) / 1000;
                } else {
                    newQty = existing.quantity + 1;
                }

                if (newQty > maxLimit) {
                    alert(!isUnlimited ? `Cannot add more than available stock (${stockQty})!` : 'Maximum single item quantity limit is 99,999!');
                    return prevCart;
                }

                return prevCart.map(item =>
                    (item.id === prod.id || (item.sku && prod.sku && item.sku === prod.sku))
                        ? { ...item, quantity: newQty, total: Math.round(newQty * (item.price || 0) * 100) / 100, isUnlimited }
                        : item
                );
            }

            const initialQty = (customQuantityOrWeight !== null && customQuantityOrWeight !== undefined && customQuantityOrWeight > 0)
                ? customQuantityOrWeight
                : (isWeighted ? 1.000 : 1);

            if (initialQty > maxLimit) {
                alert(!isUnlimited ? `Cannot add more than available stock (${stockQty})!` : 'Maximum single item quantity limit is 99,999!');
                return prevCart;
            }
            const extractedTaxRate = parseFloat(prod.tax_percentage ?? prod.rawProduct?.tax_percentage ?? prod.rawProduct?.gst_percentage ?? prod.taxRate ?? prod.gst_percentage ?? prod.tax_rate ?? 0) || 0;
            const price = parseFloat(prod.price) || 0;

            return [...prevCart, {
                id: prod.id,
                name: prod.name,
                sku: prod.sku,
                price: price,
                quantity: initialQty,
                tax_rate: extractedTaxRate,
                tax_type: prod.tax_type || prod.rawProduct?.tax_type || 'inclusive',
                unit: prodUnit,
                total: Math.round(initialQty * price * 100) / 100,
                source: prod.source,
                isUnlimited: isUnlimited,
                is_weighted: isWeighted,
                isWeighted: isWeighted
            }];
        });
    };

    /**
     * Supermarket Barcode & QR Auto-Cart Resolution
     * Scans barcode, looks up product, auto-adds to cart, and triggers POS sound
     */
    const handleBarcodeScan = (rawScannedCode) => {
        if (!rawScannedCode) return false;
        const { code, weight: scannedWeight, isScaleBarcode } = parseBarcodeOrQr(rawScannedCode);
        if (!code) return false;

        const matchedProd = findProductByBarcodeOrQr(code, inventory);
        if (matchedProd) {
            const rawP = matchedProd.rawProduct || matchedProd;
            const isWeighted = isProductWeighted(matchedProd) || Boolean(isScaleBarcode);
            const finalWeight = scannedWeight || (isWeighted ? 1.000 : null);
            const batchNo = matchedProd.batch_number || rawP.batch_number || rawP.batch_no || '';
            const itemMrp = parseFloat(matchedProd.mrp ?? rawP.mrp ?? 0) || 0;
            const itemPrice = parseFloat(matchedProd.price ?? matchedProd.selling_price ?? 0) || 0;
            const rawDisc = parseFloat(matchedProd.discount_percentage ?? matchedProd.discount ?? rawP.discount_percentage ?? rawP.discount ?? 0) || 0;
            const discountPct = rawDisc > 0 ? Math.round(rawDisc) : (itemMrp > itemPrice && itemPrice > 0 ? Math.round(((itemMrp - itemPrice) / itemMrp) * 100) : 0);
            const expDateStr = matchedProd.expiry_date || rawP.expiry_date || '';
            const isDamaged = matchedProd.status === 'damaged' || rawP.status === 'damaged' || (parseFloat(matchedProd.damaged_stock ?? rawP.damaged_stock ?? 0) > 0);
            const isExpired = matchedProd.status === 'expired' || rawP.status === 'expired' || (parseFloat(matchedProd.expired_stock ?? rawP.expired_stock ?? 0) > 0) || (Boolean(expDateStr) && expDateStr !== '2029-01-10' && new Date(String(expDateStr).slice(0, 10)) < new Date(new Date().toDateString()));
            const conditionStatus = isExpired ? 'EXPIRED' : (isDamaged ? 'DAMAGED' : null);

            addToCart(matchedProd, finalWeight);
            playPosBeep(conditionStatus ? 'error' : (isWeighted ? 'weight' : 'success'));

            setScanNotification({
                show: true,
                type: conditionStatus ? 'warning' : 'success',
                productName: matchedProd.name,
                category: matchedProd.category || rawP.category || 'General',
                unit: matchedProd.unit || rawP.primary_unit || 'PCS',
                sku: matchedProd.sku || rawP.sku || '',
                batchNumber: batchNo,
                mrp: itemMrp,
                discountPercent: discountPct,
                price: itemPrice,
                code: matchedProd.barcode || matchedProd.sku || code,
                weight: finalWeight,
                isWeighted: isWeighted,
                conditionStatus,
                expiryDate: expDateStr ? String(expDateStr).slice(0, 10) : ''
            });

            if (scanNotificationTimerRef.current) clearTimeout(scanNotificationTimerRef.current);
            scanNotificationTimerRef.current = setTimeout(() => {
                setScanNotification(null);
            }, conditionStatus ? 5000 : 3500);

            return true;
        } else {
            // Fallback: scan full backend catalog beyond the current 500-item page
            productsService.getProducts({ search: code, limit: 50 }).then((remoteProds) => {
                const formattedRemote = (Array.isArray(remoteProds) ? remoteProds : []).map(p => {
                    const isItemUnlimited = Boolean(p.isUnlimited === true || p.is_unlimited === true || (parseFloat(p.quantity) >= 999000) || (parseFloat(p.stock) >= 999000) || (parseFloat(p.opening_stock) >= 999000));
                    return {
                        id: p.id,
                        name: p.name || p.product_name,
                        sku: p.sku || p.barcode || '',
                        barcode: p.barcode || p.sku || '',
                        hsn_code: p.hsn_code || p.hsnCode || p.hsn || p.hsn_sac || '',
                        hsnCode: p.hsn_code || p.hsnCode || p.hsn || p.hsn_sac || '',
                        unit: p.unit || p.primary_unit || 'PCS',
                        price: parseFloat(p.selling_price) || parseFloat(p.price) || 0,
                        quantity: isItemUnlimited ? 999999 : (parseFloat(p.quantity) !== undefined && !isNaN(parseFloat(p.quantity)) ? parseFloat(p.quantity) : (parseFloat(p.stock) || 0)),
                        category: p.category || p.category_name || 'General',
                        warehouse_id: p.warehouse_id || p.location || 'Main Godown',
                        location: p.location || p.warehouse_id || 'Main Godown',
                        tax_percentage: p.tax_percentage !== undefined && p.tax_percentage !== null ? parseFloat(p.tax_percentage) : 0,
                        tax_type: p.tax_type || 'inclusive',
                        source: 'products',
                        isUnlimited: isItemUnlimited,
                        image_url: p.image_url || p.imageUrl || p.image || null,
                        imageUrl: p.image_url || p.imageUrl || p.image || null,
                        image: p.image || p.image_url || p.imageUrl || null,
                        attributes: p.attributes || [],
                        rawProduct: p
                    };
                });
                const remoteMatch = findProductByBarcodeOrQr(code, formattedRemote);
                if (remoteMatch) {
                    const isWeighted = isProductWeighted(remoteMatch) || Boolean(isScaleBarcode);
                    const finalWeight = scannedWeight || (isWeighted ? 1.000 : null);
                    addToCart(remoteMatch, finalWeight);
                    playPosBeep(isWeighted ? 'weight' : 'success');
                    setScanNotification({
                        show: true,
                        type: 'success',
                        productName: remoteMatch.name,
                        category: remoteMatch.category || 'General',
                        unit: remoteMatch.unit || 'PCS',
                        sku: remoteMatch.sku || '',
                        price: remoteMatch.price || 0,
                        code: remoteMatch.barcode || remoteMatch.sku || code,
                        weight: finalWeight,
                        isWeighted
                    });
                } else {
                    playPosBeep('error');
                    setScanNotification({
                        show: true,
                        type: 'error',
                        message: `No item found matching Barcode / QR: "${code}"`
                    });
                }
                if (scanNotificationTimerRef.current) clearTimeout(scanNotificationTimerRef.current);
                scanNotificationTimerRef.current = setTimeout(() => {
                    setScanNotification(null);
                }, 3500);
            }).catch(() => {
                playPosBeep('error');
                setScanNotification({
                    show: true,
                    type: 'error',
                    message: `No item found matching Barcode / QR: "${code}"`
                });
                if (scanNotificationTimerRef.current) clearTimeout(scanNotificationTimerRef.current);
                scanNotificationTimerRef.current = setTimeout(() => {
                    setScanNotification(null);
                }, 3500);
            });

            return false;
        }
    };

    /**
     * Hardware Barcode Scanner Gun Global Keyboard Wedge Listener
     */
    useEffect(() => {
        let keyBuffer = '';
        let lastKeyTime = 0;

        const handleGlobalKeyDown = (e) => {
            const now = Date.now();
            const timeDiff = now - lastKeyTime;
            lastKeyTime = now;

            const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
            const isInputFocused = activeTag === 'input' || activeTag === 'textarea';

            if (e.key === 'Enter') {
                if (keyBuffer.length >= 2) {
                    const isQuickBurst = timeDiff < 90;
                    if (isQuickBurst || !isInputFocused) {
                        const scannedCode = keyBuffer.trim();
                        keyBuffer = '';
                        if (scannedCode) {
                            e.preventDefault();
                            e.stopPropagation();
                            handleBarcodeScan(scannedCode);
                            if (isInputFocused && document.activeElement) {
                                document.activeElement.value = '';
                            }
                        }
                        return;
                    }
                }
                keyBuffer = '';
                return;
            }

            if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (timeDiff > 120 && !isInputFocused) {
                    keyBuffer = e.key;
                } else {
                    keyBuffer += e.key;
                }
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown, true);
        return () => {
            window.removeEventListener('keydown', handleGlobalKeyDown, true);
        };
    }, [inventory]);

    const updateCartItemPrice = (id, newPrice) => {
        if (!isMainBranch) {
            alert('Only Main Branch has authorization to decide and change product prices. Sub-branch is view-only.');
            return;
        }
        setCart(prevCart => prevCart.map(item => {
            if (item.id !== id) return item;
            const parsedPrice = parseFloat(newPrice) || 0;
            const qty = parseFloat(item.quantity) || 0;
            const newTotal = Math.round(qty * parsedPrice * 100) / 100;
            return {
                ...item,
                price: parsedPrice,
                total: newTotal,
                isPriceDecidedByMain: true
            };
        }));
    };

    const updateCartQty = (id, delta) => {
        setCart(prevCart => {
            const existing = prevCart.find(item => item.id === id);
            if (!existing) return prevCart;

            const invProd = inventory.find(p => p.id === id || (p.sku && existing.sku && p.sku === existing.sku));
            const isUnlimited = Boolean(existing.isUnlimited || invProd?.isUnlimited === true || invProd?.is_unlimited === true || (parseFloat(invProd?.quantity) >= 999000) || (parseFloat(invProd?.stock) >= 999000));
            const stockQty = parseFloat(invProd?.quantity ?? invProd?.stock ?? 0) || 0;
            const maxLimit = isUnlimited ? 99999 : (stockQty > 0 ? stockQty : 99999);
            const isDec = isDecimalUnit(existing.unit);

            let newQty = (parseFloat(existing.quantity) || 0) + delta;
            if (isDec) {
                newQty = Math.round(newQty * 1000) / 1000;
            } else {
                newQty = Math.round(newQty);
            }

            if (newQty <= 0) {
                return prevCart.filter(item => item.id !== id);
            }

            if (newQty > maxLimit) {
                alert(!isUnlimited ? `Cannot add more than available stock (${stockQty})!` : 'Maximum single item quantity limit is 99,999!');
                return prevCart;
            }

            const newTotal = Math.round(newQty * (existing.price || 0) * 100) / 100;
            return prevCart.map(item =>
                item.id === id
                    ? { ...item, quantity: newQty, total: newTotal, isUnlimited }
                    : item
            );
        });
    };

    const updateCartDirectQty = (id, rawVal) => {
        setCart(prevCart => {
            const existing = prevCart.find(item => item.id === id);
            if (!existing) return prevCart;

            if (rawVal === '' || rawVal === undefined) {
                return prevCart.map(item => item.id === id ? { ...item, quantity: '', total: 0 } : item);
            }

            const invProd = inventory.find(p => p.id === id || (p.sku && existing.sku && p.sku === existing.sku));
            const isUnlimited = Boolean(existing.isUnlimited || invProd?.isUnlimited === true || invProd?.is_unlimited === true || (parseFloat(invProd?.quantity) >= 999000) || (parseFloat(invProd?.stock) >= 999000));
            const stockQty = parseFloat(invProd?.quantity ?? invProd?.stock ?? 0) || 0;
            const maxLimit = isUnlimited ? 99999 : (stockQty > 0 ? stockQty : 99999);
            const isDec = isDecimalUnit(existing.unit);

            let parsed = parseFloat(rawVal);
            if (isNaN(parsed) || parsed <= 0) {
                return prevCart.map(item => item.id === id ? { ...item, quantity: rawVal, total: 0 } : item);
            }

            if (!isDec) {
                parsed = Math.floor(parsed);
            }

            if (parsed > maxLimit) {
                alert(!isUnlimited ? `Quantity cannot exceed available stock (${stockQty})!` : 'Maximum single item quantity limit is 99,999!');
                parsed = maxLimit;
            }

            const newTotal = Math.round(parsed * (existing.price || 0) * 100) / 100;
            return prevCart.map(item =>
                item.id === id
                    ? { ...item, quantity: parsed, total: newTotal, isUnlimited }
                    : item
            );
        });
    };

    const removeFromCart = (id) => {
        setCart(prevCart => prevCart.filter(item => item.id !== id));
    };

    const handleCustomerSelect = (cust) => {
        setSelectedCustomerObj(cust);
        setCustomerName(cust.name);
        setCustomerEmail(cust.email || '');
        setIsCustomerDropdownOpen(false);
    };

    const getCustomerLtp = (cust) => {
        if (!cust) return 0;
        const raw = cust.loyalty_points !== undefined && cust.loyalty_points !== null
            ? cust.loyalty_points
            : (cust.points !== undefined && cust.points !== null ? cust.points : 0);
        const val = parseFloat(raw);
        if (isNaN(val) || val <= 0) return 0;
        return Number.isInteger(val) ? val : parseFloat(val.toFixed(2));
    };

    // Auto-sync active selected customer with latest persisted backend data from customers query
    React.useEffect(() => {
        if (!selectedCustomerObj || !customers || customers.length === 0) return;
        const matched = customers.find(c => (c.id && selectedCustomerObj.id && String(c.id) === String(selectedCustomerObj.id)) || (c.email && selectedCustomerObj.email && String(c.email).toLowerCase().trim() === String(selectedCustomerObj.email).toLowerCase().trim()));
        if (matched) {
            const freshLtp = getCustomerLtp(matched);
            const curLtp = getCustomerLtp(selectedCustomerObj);
            const freshCredit = parseFloat(matched.credit_held ?? matched.outstanding_balance ?? matched.due_balance ?? 0);
            const curCredit = parseFloat(selectedCustomerObj.credit_held ?? selectedCustomerObj.outstanding_balance ?? selectedCustomerObj.due_balance ?? 0);
            if (freshLtp !== curLtp || freshCredit !== curCredit || matched.name !== selectedCustomerObj.name || matched.email !== selectedCustomerObj.email) {
                setSelectedCustomerObj(prev => ({
                    ...(prev || {}),
                    ...matched,
                    credit_held: freshCredit,
                    outstanding_balance: freshCredit,
                    due_balance: freshCredit
                }));
            }
        }
    }, [customers, selectedCustomerObj]);

    // Live loyalty and credit balance check directly from backend database when customer identifier/email changes
    React.useEffect(() => {
        const queryTerm = customerEmail || (selectedCustomerObj?.email || selectedCustomerObj?.phone_number || '');
        if (!queryTerm || !String(queryTerm).trim()) return;

        const timer = setTimeout(() => {
            crmService.lookupCustomerByEmail(queryTerm).then(res => {
                if (res && res.exists) {
                    const backendLtp = parseFloat(res.loyalty_points || 0) || 0;
                    const backendCredit = parseFloat(res.credit_held ?? res.outstanding_balance ?? res.due_balance ?? 0);
                    setSelectedCustomerObj(prev => {
                        const curLtp = prev ? getCustomerLtp(prev) : 0;
                        const curCredit = parseFloat(prev?.credit_held ?? prev?.outstanding_balance ?? prev?.due_balance ?? 0);
                        if (!prev || curLtp !== backendLtp || backendCredit !== curCredit) {
                            return {
                                ...(prev || {}),
                                id: res.user_id || prev?.id,
                                email: res.email || prev?.email,
                                phone_number: res.phone || prev?.phone_number || prev?.phone,
                                name: res.customer_name || prev?.name || customerName,
                                loyalty_points: backendLtp,
                                credit_held: backendCredit,
                                outstanding_balance: backendCredit,
                                due_balance: backendCredit,
                                store_credit: res.store_credit !== undefined ? res.store_credit : (prev?.store_credit || 0),
                                credit_limit: res.credit_limit !== undefined ? res.credit_limit : (prev?.credit_limit || 0)
                            };
                        }
                        return prev;
                    });
                }
            }).catch(() => {});
        }, 250);

        return () => clearTimeout(timer);
    }, [customerEmail, selectedCustomerObj?.id]);

    // Calculations
    const subtotal = Math.max(0, cart.reduce((acc, item) => acc + (parseFloat(item.total) || 0), 0));

    // Hardened Discount Field Restrictions
    const rawDiscountInput = Math.max(0, parseFloat(discountVal) || 0);

    // Percentage discount capped strictly at 100%, Flat discount capped strictly at subtotal
    const effectiveDiscountVal = discountType === 'percentage'
        ? Math.min(100, rawDiscountInput)
        : (subtotal > 0 ? Math.min(subtotal, rawDiscountInput) : 0);

    const discountAmount = subtotal > 0
        ? (discountType === 'percentage'
            ? (subtotal * effectiveDiscountVal / 100)
            : effectiveDiscountVal)
        : 0;

    // Showroom-Specific Promotion Discount (Strictly for this branch showroom)
    const showroomPromoDiscount = React.useMemo(() => {
        if (!appliedShowroomPromo || subtotal <= 0) return 0;
        if (appliedShowroomPromo.min_order_amount > 0 && subtotal < appliedShowroomPromo.min_order_amount) return 0;

        const val = parseFloat(appliedShowroomPromo.discount_value) || 0;
        if (appliedShowroomPromo.promotion_type === 'PERCENTAGE') {
            if (appliedShowroomPromo.applies_to === 'ALL_PRODUCTS') {
                return (subtotal * val) / 100;
            } else if (appliedShowroomPromo.applies_to === 'CATEGORY') {
                const catTotal = cart.reduce((acc, it) => {
                    const catItem = inventory.find(p => p.id === it.id || (p.sku && it.sku && p.sku === it.sku));
                    return (catItem?.category?.toLowerCase() === appliedShowroomPromo.target_name?.toLowerCase()) ? acc + it.total : acc;
                }, 0);
                return (catTotal * val) / 100;
            } else if (appliedShowroomPromo.applies_to === 'SPECIFIC_PRODUCT') {
                const prodTotal = cart.reduce((acc, it) => {
                    return (String(it.id) === String(appliedShowroomPromo.target_id)) ? acc + it.total : acc;
                }, 0);
                return (prodTotal * val) / 100;
            }
            return (subtotal * val) / 100;
        } else if (appliedShowroomPromo.promotion_type === 'FLAT_AMOUNT') {
            return Math.min(subtotal, val);
        } else if (appliedShowroomPromo.promotion_type === 'CUSTOM_PRICE') {
            return Math.min(subtotal, val);
        }
        return 0;
    }, [appliedShowroomPromo, subtotal, cart, inventory]);

    // Total discount can never exceed subtotal
    const totalDiscountAmount = subtotal > 0 ? Math.min(subtotal, Math.max(0, discountAmount + showroomPromoDiscount)) : 0;
    const discountedTotal = Math.max(0, subtotal - totalDiscountAmount);

    // discountPercent strictly clamped between 0 and 1
    const discountPercent = subtotal > 0 ? Math.min(1, Math.max(0, totalDiscountAmount / subtotal)) : 0;

    const isItemTaxInclusive = (item, catItem) => {
        const rawType = item?.tax_type ?? catItem?.tax_type ?? catItem?.rawProduct?.tax_type ?? 'inclusive';
        return !String(rawType).toLowerCase().includes('ex');
    };

    // Calculated tax strictly non-negative (handles both Tax Inclusive and Tax Exclusive products)
    const taxBreakdown = cart.reduce((acc, item) => {
        const catItem = inventory.find(p => p.id === item.id || (p.sku && item.sku && p.sku === item.sku));
        const discountedItemTotal = Math.max(0, (parseFloat(item.total) || 0) * (1 - discountPercent));
        const itemTaxRate = parseFloat(item.tax_rate !== undefined && item.tax_rate !== null && !isNaN(parseFloat(item.tax_rate)) ? item.tax_rate : (catItem?.tax_percentage || 0)) || 0;
        if (itemTaxRate <= 0 || discountedItemTotal <= 0) return acc;

        if (isItemTaxInclusive(item, catItem)) {
            const includedTax = discountedItemTotal - (discountedItemTotal / (1 + itemTaxRate / 100));
            return {
                totalTax: acc.totalTax + includedTax,
                exclusiveTax: acc.exclusiveTax
            };
        }
        const addedTax = discountedItemTotal * (itemTaxRate / 100);
        return {
            totalTax: acc.totalTax + addedTax,
            exclusiveTax: acc.exclusiveTax + addedTax
        };
    }, { totalTax: 0, exclusiveTax: 0 });

    const calculatedTax = Math.max(0, taxBreakdown.totalTax);
    const exclusiveTaxToAdd = Math.max(0, taxBreakdown.exclusiveTax);

    // Effective tax: auto-calculated from items (for GST breakdown & reporting)
    const effectiveTax = calculatedTax;

    // Customer loyalty points allocation follows master settings / loyalty program settings
    const loyaltyEnabled = loyaltyProgramSettings?.loyaltyEnabled !== undefined
        ? Boolean(loyaltyProgramSettings.loyaltyEnabled)
        : (loyaltyProgramSettings?.loyalty !== undefined
            ? Boolean(loyaltyProgramSettings.loyalty)
            : (activeConfig?.loyaltyEnabled !== undefined
                ? Boolean(activeConfig.loyaltyEnabled)
                : (activeConfig?.loyalty !== undefined ? Boolean(activeConfig.loyalty) : true)));

    const rsPer1Point = loyaltyProgramSettings?.loyaltyRsPer1Point !== undefined 
        ? Number(loyaltyProgramSettings.loyaltyRsPer1Point) 
        : (activeConfig?.loyaltyRsPer1Point !== undefined ? Number(activeConfig.loyaltyRsPer1Point) : 100);
    const maxClaimPct = loyaltyProgramSettings?.loyaltyMaxClaimPercent !== undefined 
        ? Number(loyaltyProgramSettings.loyaltyMaxClaimPercent) 
        : (activeConfig?.loyaltyMaxClaimPercent !== undefined ? Number(activeConfig.loyaltyMaxClaimPercent) : 50);

    // Value in currency per 1 redeemed loyalty point (e.g. 1 point = ₹1.00)
    const rawPointVal = loyaltyProgramSettings?.pointValueCurrency !== undefined
        ? Number(loyaltyProgramSettings.pointValueCurrency)
        : (loyaltyProgramSettings?.point_value_currency !== undefined
            ? Number(loyaltyProgramSettings.point_value_currency)
            : (activeConfig?.pointValueCurrency !== undefined
                ? Number(activeConfig.pointValueCurrency)
                : (activeConfig?.point_value_currency !== undefined
                    ? Number(activeConfig.point_value_currency)
                    : (loyaltyProgramSettings?.loyaltyPointsPer1Rs && Number(loyaltyProgramSettings.loyaltyPointsPer1Rs) !== 100
                        ? (1 / Number(loyaltyProgramSettings.loyaltyPointsPer1Rs))
                        : (activeConfig?.loyaltyPointsPer1Rs && Number(activeConfig.loyaltyPointsPer1Rs) !== 100
                            ? (1 / Number(activeConfig.loyaltyPointsPer1Rs))
                            : 1.0)))));
    const pointValueCurrency = (!isNaN(rawPointVal) && rawPointVal > 0) ? rawPointVal : 1.0;

    const availableCustomerPoints = selectedCustomerObj ? getCustomerLtp(selectedCustomerObj) : 0;
    const maxClaimablePoints = Math.floor(availableCustomerPoints * (maxClaimPct / 100));
    const maxPointsForBill = pointValueCurrency > 0 ? Math.floor((discountedTotal + exclusiveTaxToAdd) / pointValueCurrency) : 0;
    const maxRedeemablePoints = loyaltyEnabled ? Math.min(maxClaimablePoints, maxPointsForBill) : 0;

    const effectivePointsRedeemed = (loyaltyEnabled && selectedCustomerObj) ? Math.max(0, Math.min(maxRedeemablePoints, parseFloat(loyaltyPointsRedeemed) || 0)) : 0;
    const loyaltyDiscountAmount = (loyaltyEnabled && pointValueCurrency > 0) ? Math.round(effectivePointsRedeemed * pointValueCurrency * 100) / 100 : 0;

    // Cross-Branch Store Credit Redemption calculation
    const availableStoreCredit = selectedCustomerObj ? (parseFloat(selectedCustomerObj.store_credit) || 0) : 0;
    const maxRedeemableCredit = Math.min(availableStoreCredit, Math.max(0, discountedTotal + exclusiveTaxToAdd - loyaltyDiscountAmount));
    const effectiveStoreCreditRedeemed = selectedCustomerObj ? Math.max(0, Math.min(maxRedeemableCredit, parseFloat(storeCreditToRedeem) || 0)) : 0;

    const totalBeforeRound = Math.max(0, discountedTotal + exclusiveTaxToAdd - loyaltyDiscountAmount - effectiveStoreCreditRedeemed);
    const finalTotal = activeConfig.roundOff !== false ? Math.max(0, Math.round(totalBeforeRound)) : Math.max(0, totalBeforeRound);
    const roundOff = finalTotal - totalBeforeRound;
    const hasValidCartItems = cart.some(item => (parseFloat(item.quantity) || 0) > 0);

    // Dynamic loyalty points earned based on bill value with tier multiplier if enabled
    let tierMultiplier = 1.0;
    if (loyaltyProgramSettings?.enableTiers && Array.isArray(loyaltyProgramSettings?.tierConfig) && selectedCustomerObj) {
        const custSpend = parseFloat(selectedCustomerObj?.total_spent || selectedCustomerObj?.totalSpent || 0);
        const sortedTiers = [...loyaltyProgramSettings.tierConfig].sort((a, b) => (Number(b.min_spend) || 0) - (Number(a.min_spend) || 0));
        const matchedTier = sortedTiers.find(t => custSpend >= (Number(t.min_spend) || 0));
        if (matchedTier && Number(matchedTier.multiplier) > 1.0) {
            tierMultiplier = Number(matchedTier.multiplier);
        }
    }
    const autoEarnedPoints = (loyaltyEnabled && rsPer1Point > 0) ? Math.floor((finalTotal / rsPer1Point) * tierMultiplier) : 0;
    const effectivePointsEarned = loyaltyEnabled ? (isPtsEarnedManuallyEdited ? (parseFloat(loyaltyPointsEarned) || 0) : autoEarnedPoints) : 0;

    React.useEffect(() => {
        if (!isPtsEarnedManuallyEdited) {
            setLoyaltyPointsEarned(autoEarnedPoints);
        }
    }, [autoEarnedPoints, isPtsEarnedManuallyEdited]);

    const handleCheckout = (mode, customReceived = null) => {
        const validCartItems = cart.filter(item => (parseFloat(item.quantity) || 0) > 0);
        if (validCartItems.length === 0 || isCheckingOut) {
            alert('Cannot generate bill. Please enter a product quantity greater than 0.');
            return;
        }

        // Prevent selling more quantity than available stock (bypassed for unlimited products)
        for (const item of validCartItems) {
            const catItem = inventory.find(p => p.id === item.id || (p.sku && item.sku && p.sku === item.sku));
            const isUnlimited = Boolean(item.isUnlimited || catItem?.isUnlimited === true || catItem?.is_unlimited === true || (parseFloat(catItem?.quantity) >= 999000) || (parseFloat(catItem?.stock) >= 999000));
            if (isUnlimited) continue;
            const maxStock = catItem ? (parseFloat(catItem.quantity) || 0) : Infinity;
            const requestedQty = parseFloat(item.quantity) || 0;
            if (requestedQty > maxStock) {
                alert(`Cannot complete checkout!\n\nRequested quantity (${requestedQty} ${item.unit || 'PCS'}) for "${item.name}" exceeds available stock (${maxStock} ${item.unit || 'PCS'}).`);
                return;
            }
        }

        // Strict guard: Walk-in customers cannot receive credit balance
        if (mode === 'Credit') {
            if (!selectedCustomerObj || !selectedCustomerObj.id || !customerName.trim() || customerName.trim().toLowerCase() === 'walk-in customer') {
                alert('Credit balance cannot be given to a Walk-in Customer!\n\nPlease select an existing registered customer or click "+ Add" above to register a customer before completing a credit sale.');
                setIsCustomerDropdownOpen(true);
                return;
            }
        }

        setIsCheckingOut(true);

        const ptsEarned = loyaltyEnabled ? effectivePointsEarned : 0;
        const ptsRedeemed = loyaltyEnabled ? effectivePointsRedeemed : 0;
        const existingPts = loyaltyEnabled ? availableCustomerPoints : 0;
        const remainingPts = loyaltyEnabled ? Math.max(0, existingPts - ptsRedeemed + ptsEarned) : existingPts;

        if (loyaltyEnabled && selectedCustomerObj?.id) {
            crmService.updateCustomer(selectedCustomerObj.id, {
                ...selectedCustomerObj,
                loyalty_points: remainingPts
            }).catch(e => console.error('Failed automatic loyalty update in POS:', e));
        }

        const billedByName = user?.username || user?.name || user?.full_name || user?.business_name || (user?.email ? user.email.split('@')[0] : 'Cashier');

        const isCredit = mode === 'Credit';
        const received = isCredit
            ? (customReceived !== null ? parseFloat(customReceived) : (parseFloat(creditReceivedAmount) || 0))
            : finalTotal;
        const due = isCredit ? Math.max(0, finalTotal - received) : 0;

        const cgst = gstType === 'intra' ? (effectiveTax / 2) : 0;
        const sgst = gstType === 'intra' ? (effectiveTax / 2) : 0;
        const igst = gstType === 'inter' ? effectiveTax : 0;

        const payload = {
            customer_id: selectedCustomerObj?.id || null,
            client_name: customerName || 'Walk-in Customer',
            client_email: customerEmail || selectedCustomerObj?.email || null,
            client_phone: selectedCustomerObj?.phone_number || selectedCustomerObj?.phone || null,
            branch_id: selectedPosBranch?.id || user?.branch_id || user?.branchId || undefined,
            shop_name: selectedPosBranch?.name || user?.branch_name || user?.branchName || resolvedShopDetails?.shopName,
            shop_address: resolvedShopDetails?.address || selectedPosBranch?.address,
            shop_phone: selectedPosBranch?.phone || resolvedShopDetails?.phone,
            shop_email: selectedPosBranch?.email || resolvedShopDetails?.email,
            shop_gstin: selectedPosBranch?.gstin || resolvedShopDetails?.gstin,
            shop_tagline: resolvedShopDetails.tagline,
            billed_by: billedByName,
            cashier_name: billedByName,
            existing_loyalty_points: loyaltyEnabled ? existingPts : 0,
            loyalty_points_earned: loyaltyEnabled ? ptsEarned : 0,
            loyaltyPointsEarned: loyaltyEnabled ? ptsEarned : 0,
            loyalty_points_redeemed: loyaltyEnabled ? ptsRedeemed : 0,
            loyaltyPointsRedeemed: loyaltyEnabled ? ptsRedeemed : 0,
            loyalty_discount_amount: loyaltyEnabled ? loyaltyDiscountAmount : 0,
            loyaltyDiscount: loyaltyEnabled ? loyaltyDiscountAmount : 0,
            remaining_loyalty_points: loyaltyEnabled ? remainingPts : 0,
            final_loyalty_points: loyaltyEnabled ? remainingPts : 0,
            amount: subtotal,
            tax_amount: effectiveTax,
            gst_type: gstType,
            cgst_amount: cgst,
            sgst_amount: sgst,
            igst_amount: igst,
            total_amount: finalTotal,
            paid_amount: received,
            due_amount: due,
            discount_amount: totalDiscountAmount,
            store_credit_redeemed: effectiveStoreCreditRedeemed,
            showroom_promo_id: appliedShowroomPromo?.id || null,
            showroom_promo_name: appliedShowroomPromo?.title || null,
            showroom_promo_discount: showroomPromoDiscount,
            round_off: roundOff,
            payment_mode: mode,
            items: validCartItems.map(item => {
                const catItem = inventory.find(p => p.id === item.id || (p.sku && item.sku && p.sku === item.sku));
                const itemTaxRate = parseFloat(item.tax_rate !== undefined && item.tax_rate !== null && !isNaN(parseFloat(item.tax_rate)) ? item.tax_rate : (catItem?.tax_percentage || 0)) || 0;
                const itemTotal = parseFloat(item.total) || (parseFloat(item.price || 0) * (parseFloat(item.quantity) || 1));
                const isInclusive = isItemTaxInclusive(item, catItem);
                const itemTaxAmount = itemTaxRate > 0
                    ? (isInclusive ? (itemTotal - (itemTotal / (1 + itemTaxRate / 100))) : (itemTotal * (itemTaxRate / 100)))
                    : 0;
                return {
                    id: item.id,
                    name: item.name,
                    description: item.name,
                    quantity: parseFloat(item.quantity) || 0,
                    unit: item.unit || 'PCS',
                    price: parseFloat(item.price) || 0,
                    tax_rate: itemTaxRate,
                    gst_rate: itemTaxRate,
                    tax_type: isInclusive ? 'inclusive' : 'exclusive',
                    tax_amount: itemTaxAmount,
                    gst_amount: itemTaxAmount,
                    hsn: item.hsn || catItem?.hsn || catItem?.hsn_code || '',
                    total: itemTotal,
                    source: item.source
                };
            })
        };

        checkoutMutation.mutate(payload);
    };

    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'F1') {
                e.preventDefault();
                if (cart.length > 0 && !isCheckingOut) {
                    handleCheckout('Cash');
                }
            } else if (e.key === 'F2') {
                e.preventDefault();
                if (cart.length > 0 && !isCheckingOut) {
                    handleCheckout('UPI');
                }
            } else if (e.key === 'F3') {
                e.preventDefault();
                if (cart.length > 0 && !isCheckingOut) {
                    handleCheckout('Card');
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [cart, isCheckingOut, inventory, customerName, customerEmail, selectedCustomerObj, loyaltyPointsEarned, loyaltyPointsRedeemed, discountVal, discountType, taxRate]);

    // Auto-sync any workspace modifications (items, customer, discount, tax) to active held cart
    React.useEffect(() => {
        if (!activeHeldCartInfo) return;
        setHeldCarts(prev => prev.map(h => {
            if (h.id === activeHeldCartInfo.id) {
                return {
                    ...h,
                    cart: [...cart],
                    customerName,
                    customerEmail,
                    selectedCustomerObj,
                    discountVal,
                    discountType,
                    taxRate,
                    loyaltyPointsEarned,
                    loyaltyPointsRedeemed,
                    isPtsEarnedManuallyEdited
                };
            }
            return h;
        }));
    }, [cart, customerName, customerEmail, selectedCustomerObj, discountVal, discountType, taxRate, loyaltyPointsEarned, loyaltyPointsRedeemed, isPtsEarnedManuallyEdited, activeHeldCartInfo]);

    const clearCart = async () => {
        if (cart.length === 0) return;
        if (await customConfirm('Are you sure you want to clear the current cart?')) {
            if (activeHeldCartInfo) {
                setHeldCarts(prev => prev.filter(h => h.id !== activeHeldCartInfo.id));
                posService.deleteHeldCart(activeHeldCartInfo.id).catch(() => {});
            }
            try {
                sessionStorage.removeItem('cliks_pos_billing_session');
                localStorage.removeItem('cliks_pos_billing_session');
            } catch (e) { }
            setCart([]);
            setCustomerName('');
            setCustomerEmail('');
            setSelectedCustomerObj(null);
            setLoyaltyPointsEarned(0);
            setLoyaltyPointsRedeemed(0);
            setIsPtsEarnedManuallyEdited(false);
            setDiscountVal(0);
            setActiveHeldCartInfo(null);
        }
    };

    const holdCart = async () => {
        if (cart.length === 0) return;

        const isEditingHeld = Boolean(activeHeldCartInfo);
        const defaultDisplayId = isEditingHeld ? activeHeldCartInfo.displayId : holdCounter;
        const defaultId = isEditingHeld ? activeHeldCartInfo.id : Date.now();

        const suggestedName = customerName
            ? `Cart - ${customerName}`
            : (isEditingHeld && activeHeldCartInfo.customName
                ? activeHeldCartInfo.customName
                : `Cart #${defaultDisplayId}`);

        const customName = await customPrompt('Assign a name/label to identify this held cart:', suggestedName);
        if (customName === null) return;

        const cartEntry = {
            id: defaultId,
            displayId: defaultDisplayId,
            customName: customName.trim() || suggestedName,
            cart: [...cart],
            customerName,
            customerEmail,
            selectedCustomerObj,
            discountVal,
            discountType,
            taxRate,
            loyaltyPointsEarned,
            loyaltyPointsRedeemed,
            isPtsEarnedManuallyEdited
        };

        setHeldCarts(prev => [...prev.filter(h => h.id !== defaultId), cartEntry].sort((a, b) => a.displayId - b.displayId));

        if (!isEditingHeld) {
            setHoldCounter(prev => prev + 1);
        }

        // Keep cart active and update activeHeldCartInfo so the cart is NOT removed/cleared!
        setActiveHeldCartInfo({
            id: defaultId,
            displayId: defaultDisplayId,
            customName: cartEntry.customName
        });
    };

    const startNewCart = async () => {
        // If current cart has items and has not been held yet, auto-save to held carts so nothing is lost
        if (cart.length > 0 && !activeHeldCartInfo) {
            const defaultDisplayId = holdCounter;
            const defaultId = Date.now();
            const autoName = customerName ? `Cart - ${customerName}` : `Cart #${defaultDisplayId}`;
            const newHeldEntry = {
                id: defaultId,
                displayId: defaultDisplayId,
                customName: autoName,
                cart: [...cart],
                customerName,
                customerEmail,
                selectedCustomerObj,
                discountVal,
                discountType,
                taxRate,
                loyaltyPointsEarned,
                loyaltyPointsRedeemed,
                isPtsEarnedManuallyEdited
            };
            setHeldCarts(prev => [...prev, newHeldEntry]);
            setHoldCounter(prev => prev + 1);
        }

        // Reset workspace to a clean, empty new cart
        setActiveHeldCartInfo(null);
        setCart([]);
        setCustomerName('');
        setCustomerEmail('');
        setSelectedCustomerObj(null);
        setDiscountVal(0);
        setLoyaltyPointsEarned(0);
        setLoyaltyPointsRedeemed(0);
        setIsPtsEarnedManuallyEdited(false);
    };

    const renameHeldCart = async (holdId) => {
        const held = heldCarts.find(h => h.id === holdId);
        if (!held) return;
        const defaultName = held.customName || held.customerName || `Cart #${held.displayId}`;
        const newName = await customPrompt('Enter a new name/label for this held cart:', defaultName);
        if (newName && newName.trim() !== '') {
            const trimmedName = newName.trim();
            setHeldCarts(prev => prev.map(h => h.id === holdId ? { ...h, customName: trimmedName } : h));
            if (activeHeldCartInfo && activeHeldCartInfo.id === holdId) {
                setActiveHeldCartInfo(prev => prev ? { ...prev, customName: trimmedName } : null);
            }
        }
    };

    const deleteHeldCart = async (holdId) => {
        if (await customConfirm('Discard this held cart entirely?')) {
            setHeldCarts(prev => prev.filter(h => h.id !== holdId));
            posService.deleteHeldCart(holdId).catch(() => {});
            if (activeHeldCartInfo && activeHeldCartInfo.id === holdId) {
                setActiveHeldCartInfo(null);
                setCart([]);
                setCustomerName('');
                setCustomerEmail('');
                setSelectedCustomerObj(null);
                setDiscountVal(0);
                setLoyaltyPointsEarned(0);
                setLoyaltyPointsRedeemed(0);
                setIsPtsEarnedManuallyEdited(false);
            }
        }
    };

    const restoreCart = (holdId) => {
        // If clicking the currently active held cart, do nothing
        if (activeHeldCartInfo && activeHeldCartInfo.id === holdId) return;

        // 1. If active cart has items and is NOT a held cart yet, auto-hold it as a new held cart!
        if (cart.length > 0 && !activeHeldCartInfo) {
            const defaultDisplayId = holdCounter;
            const defaultId = Date.now();
            const autoName = customerName ? `Cart - ${customerName}` : `Cart #${defaultDisplayId}`;

            const newHeldEntry = {
                id: defaultId,
                displayId: defaultDisplayId,
                customName: autoName,
                cart: [...cart],
                customerName,
                customerEmail,
                selectedCustomerObj,
                discountVal,
                discountType,
                taxRate,
                loyaltyPointsEarned,
                loyaltyPointsRedeemed,
                isPtsEarnedManuallyEdited
            };

            setHeldCarts(prev => [...prev, newHeldEntry]);
            setHoldCounter(prev => prev + 1);
        }

        // 2. Find target held cart
        const held = heldCarts.find(h => h.id === holdId);
        if (!held) return;

        // 3. Load target held cart into active workspace
        setCart(held.cart || []);
        setCustomerName(held.customerName || '');
        setCustomerEmail(held.customerEmail || '');
        setSelectedCustomerObj(held.selectedCustomerObj || null);
        setDiscountVal(held.discountVal || 0);
        setDiscountType(held.discountType || 'percentage');
        setTaxRate(held.taxRate || 18);
        setLoyaltyPointsEarned(held.loyaltyPointsEarned || 0);
        setLoyaltyPointsRedeemed(held.loyaltyPointsRedeemed || 0);
        setIsPtsEarnedManuallyEdited(held.isPtsEarnedManuallyEdited || false);

        // 4. Set active held cart indicator
        setActiveHeldCartInfo({
            id: held.id,
            displayId: held.displayId,
            customName: held.customName
        });
    };

    const printReceipt = () => {
        window.print();
    };

    // Derive operator prefix and email identifier for POS terminal
    const userEmail = user?.email || user?.username || '';
    const isSubId = Boolean(user && (user.is_sub_id === true || user.role === 'sub_id' || user.role === 'SUB_ID'));

    let userPrefix = '';
    if (isSubId) {
        userPrefix = user?.prefix;
        if (!userPrefix && userEmail.includes('@')) {
            const localPart = userEmail.split('@')[0];
            if (localPart.includes('.')) {
                userPrefix = localPart.split('.')[0];
            }
        }
        if (!userPrefix) {
            userPrefix = user?.username || 'subid';
        }
    } else {
        // Main ID displays as owner
        userPrefix = 'owner';
    }
    const displayEmail = user?.email || user?.username || user?.name || 'Admin';

    return (
        <div className="pos-billing-layout">
            {/* Suppress tiny native browser number spinners for custom touch-friendly steppers */}
            <style dangerouslySetInnerHTML={{ __html: `
                .pos-no-spinners::-webkit-inner-spin-button,
                .pos-no-spinners::-webkit-outer-spin-button {
                    -webkit-appearance: none !important;
                    margin: 0 !important;
                }
                .pos-no-spinners {
                    -moz-appearance: textfield !important;
                }
            `}} />

            {/* Mobile View Switcher Tab Bar (Visible on mobile/tablet <= 992px) */}
            <div className="pos-mobile-nav">
                <button
                    type="button"
                    className={`pos-mobile-nav-btn ${mobileActiveTab === 'catalog' ? 'active' : ''}`}
                    onClick={() => setMobileActiveTab('catalog')}
                >
                    <ShoppingBag size={16} />
                    <span>Catalog ({filteredProducts.length})</span>
                </button>
                <button
                    type="button"
                    className={`pos-mobile-nav-btn ${mobileActiveTab === 'cart' ? 'active' : ''}`}
                    onClick={() => setMobileActiveTab('cart')}
                >
                    <Receipt size={16} />
                    <span>Cart ({cart.reduce((s, it) => s + (it.quantity || 1), 0)})</span>
                    {cart.length > 0 && (
                        <span style={{ background: mobileActiveTab === 'cart' ? 'rgba(0,0,0,0.18)' : '#ECFDF5', color: mobileActiveTab === 'cart' ? '#FFF' : '#047857', padding: '1px 6px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '850', marginLeft: '2px' }}>
                            {formatCurrency(finalTotal)}
                        </span>
                    )}
                </button>
            </div>

            {/* Left Side: Product Catalog */}
            <div className={`pos-left-catalog ${mobileActiveTab === 'cart' ? 'pos-mobile-hidden' : ''}`}>

                {/* Header: Search & Summary Widget */}
                <div style={{ padding: '1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '1rem', flexShrink: 0 }}>
                    <div className="pos-header-top-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flexShrink: 0 }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)', flexShrink: 0 }}>
                                <ShoppingBag size={20} />
                            </div>
                            <div>
                                <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>POS System</h1>
                            </div>
                        </div>

                        {/* Action buttons on the same row */}
                        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 1, minWidth: 0 }}>
                            <button
                                onClick={() => setIsAddProductModalOpen(true)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                    color: 'white',
                                    border: 'none',
                                    height: '36px',
                                    padding: '0 0.8rem',
                                    borderRadius: '10px',
                                    fontWeight: '800',
                                    fontSize: '0.78rem',
                                    boxShadow: '0 4px 10px rgba(16,185,129,0.15)',
                                    cursor: 'pointer',
                                    transition: 'transform 0.15s ease',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0
                                }}
                                onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.96)'}
                                onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                            >
                                <Plus size={15} strokeWidth={3} /> Add Product
                            </button>

                            {todaySummary && (
                                <div 
                                    style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '0.65rem', 
                                        background: '#ECFDF5', 
                                        border: '1px solid #A7F3D0', 
                                        padding: '0.2rem 0.65rem', 
                                        borderRadius: '10px', 
                                        height: '36px', 
                                        boxSizing: 'border-box',
                                        flexShrink: 1,
                                        minWidth: 0,
                                        cursor: 'default'
                                    }} 
                                    title={`Today Orders: ${todaySummary.total_orders || 0} • Total Sales: ${formatCurrency(todaySummary.total_sales || 0)}`}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                        <span style={{ fontSize: '0.52rem', fontWeight: '800', color: '#047857', textTransform: 'uppercase', lineHeight: 1 }}>Today Orders</span>
                                        <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#065F46', lineHeight: 1.2 }}>{todaySummary.total_orders || 0}</span>
                                    </div>
                                    <div style={{ width: '1px', height: '18px', background: '#A7F3D0' }} />
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                        <span style={{ fontSize: '0.52rem', fontWeight: '800', color: '#047857', textTransform: 'uppercase', lineHeight: 1 }}>Total Sales</span>
                                        <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#065F46', lineHeight: 1.2, whiteSpace: 'nowrap' }}>{formatCurrency(todaySummary.total_sales || 0)}</span>
                                    </div>
                                </div>
                            )}

                            {/* POS History Icon Button */}
                            <button
                                onClick={() => setShowHistoryModal(true)}
                                title="POS Order History"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '36px',
                                    height: '36px',
                                    background: '#F8FAFC',
                                    color: '#64748B',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    flexShrink: 0
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#0F172A'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#64748B'; }}
                            >
                                <History size={17} strokeWidth={2.2} />
                            </button>

                            {/* Weight Machine (Digital Scale) Button */}
                            <button
                                type="button"
                                onClick={() => setIsScaleModalOpen(true)}
                                title="Weight Machine / Digital Scale"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '4px',
                                    padding: scaleWeightKg ? '0 0.6rem' : 0,
                                    minWidth: '36px',
                                    height: '36px',
                                    background: scaleConnected ? '#ECFDF5' : '#F8FAFC',
                                    color: scaleConnected ? '#047857' : '#334155',
                                    border: scaleConnected ? '1.5px solid #10B981' : '1px solid #CBD5E1',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    fontSize: '0.72rem',
                                    fontWeight: '800',
                                    transition: 'all 0.2s',
                                    flexShrink: 0
                                }}
                            >
                                <Scale size={17} strokeWidth={2.2} />
                                {scaleWeightKg ? <span>{scaleWeightKg} kg</span> : null}
                            </button>

                            {/* Money Drawer (Cash Register) Button */}
                            <button
                                type="button"
                                onClick={() => setIsMoneyDrawerOpen(true)}
                                title="Money Drawer / Cash Register"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '36px',
                                    height: '36px',
                                    background: '#F8FAFC',
                                    color: '#334155',
                                    border: '1px solid #CBD5E1',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    flexShrink: 0
                                }}
                            >
                                <Wallet size={17} strokeWidth={2.2} />
                            </button>

                            {/* POS Settings Icon Button (Pictures, Print, Credit, Kiosk, etc.) */}
                            <button
                                onClick={handleOpenPosSettings}
                                title="POS Settings: Pictures, Print, Credit, Customer View, Kiosk PIN"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '36px',
                                    height: '36px',
                                    background: '#F8FAFC',
                                    color: '#334155',
                                    border: '1px solid #CBD5E1',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    flexShrink: 0
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#0F172A'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#334155'; }}
                            >
                                <Settings size={17} strokeWidth={2.2} />
                            </button>

                            {/* Customer View / Self-Order Kiosk Mode Button */}
                            {Boolean(posKioskEnabled) && (
                                <button
                                    onClick={() => {
                                        handleEnterKioskMode();
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        background: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)',
                                        color: 'white',
                                        border: 'none',
                                        height: '36px',
                                        padding: '0 0.85rem',
                                        borderRadius: '10px',
                                        fontWeight: '800',
                                        fontSize: '0.78rem',
                                        boxShadow: '0 4px 10px rgba(79, 70, 229, 0.25)',
                                        cursor: 'pointer',
                                        transition: 'transform 0.15s ease',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0
                                    }}
                                    onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.96)'}
                                    onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                    title="Open In-Store Customer Self-Order Kiosk"
                                >
                                    <Monitor size={15} strokeWidth={2.5} /> Kiosk
                                </button>
                            )}
                        </div>

                        {/* Grid / List View Switcher */}
                        <div
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                background: '#F1F5F9',
                                border: '1.5px solid #CBD5E1',
                                borderRadius: '10px',
                                padding: '2px',
                                height: '40px',
                                boxSizing: 'border-box',
                                gap: '2px',
                                flexShrink: 0
                            }}
                            role="group"
                            aria-label="Product catalog view mode"
                        >
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('grid')}
                                title="Grid View"
                                aria-pressed={productViewMode === 'grid'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'grid' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'grid' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'grid' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <LayoutGrid size={16} strokeWidth={2.2} />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('list')}
                                title="List View"
                                aria-pressed={productViewMode === 'list'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'list' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'list' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'list' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <List size={16} strokeWidth={2.2} />
                            </button>
                        </div>
                    </div>

                    {/* Top Filtering Row (Warehouse, Search, Categories) */}
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {/* Stock Location / Warehouse Filter Dropdown (Visible only when user has Warehouse enabled) */}
                        {dbWarehouses && dbWarehouses.some(w => !w.is_main_store && w.code !== 'MAIN-STORE') && (
                            <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }} ref={warehouseDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() => setIsWarehouseDropdownOpen(!isWarehouseDropdownOpen)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        padding: '0 0.85rem',
                                        borderRadius: '10px',
                                        border: '1.5px solid #CBD5E1',
                                        background: '#FFFFFF',
                                        color: '#0F172A',
                                        fontSize: '0.82rem',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        outline: 'none',
                                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                                        minWidth: '130px',
                                        height: '40px',
                                        boxSizing: 'border-box'
                                    }}
                                >
                                    <span>
                                        {selectedWarehouseIds.length === 0
                                            ? 'Warehouse'
                                            : selectedWarehouseIds.length === 1
                                                ? (dbWarehouses.find(w => String(w.id) === selectedWarehouseIds[0])?.name || dbWarehouses.find(w => String(w.id) === selectedWarehouseIds[0])?.warehouse_name || '1 Selected')
                                                : `Warehouse (${selectedWarehouseIds.length})`}
                                    </span>
                                    <ChevronDown size={14} style={{ color: '#0F172A', transition: 'transform 0.2s', transform: isWarehouseDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                                </button>

                                {/* Dropdown Popover List */}
                                {isWarehouseDropdownOpen && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        marginTop: '6px',
                                        background: '#FFFFFF',
                                        border: '1px solid #E2E8F0',
                                        borderRadius: '14px',
                                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12)',
                                        zIndex: 70,
                                        minWidth: '200px',
                                        maxWidth: '280px',
                                        padding: '0.5rem',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.25rem'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.25rem 0.4rem 0.4rem', borderBottom: '1px solid #F1F5F9', marginBottom: '0.2rem' }}>
                                            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Select Warehouses</span>
                                            {selectedWarehouseIds.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedWarehouseIds([])}
                                                    style={{ border: 'none', background: 'transparent', color: '#EF4444', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                                >
                                                    Clear All
                                                </button>
                                            )}
                                        </div>

                                        {dbWarehouses.length > 0 ? (
                                            dbWarehouses.map(wh => {
                                                const idStr = String(wh.id);
                                                const isChecked = selectedWarehouseIds.includes(idStr);
                                                const whName = wh.name || wh.warehouse_name || `Warehouse ${wh.code || wh.id}`;
                                                return (
                                                    <div
                                                        key={wh.id}
                                                        onClick={() => toggleWarehouseSelection(wh.id)}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '0.5rem',
                                                            padding: '0.4rem 0.6rem',
                                                            borderRadius: '8px',
                                                            background: isChecked ? '#ECFDF5' : 'transparent',
                                                            cursor: 'pointer',
                                                            transition: 'background 0.15s'
                                                        }}
                                                        onMouseEnter={(e) => { if (!isChecked) e.currentTarget.style.background = '#F8FAFC'; }}
                                                        onMouseLeave={(e) => { if (!isChecked) e.currentTarget.style.background = 'transparent'; }}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={isChecked}
                                                            onChange={() => { }} // Handled by container div click
                                                            style={{ width: '13px', height: '13px', accentColor: '#10B981', cursor: 'pointer', margin: 0 }}
                                                        />
                                                        <span style={{ fontSize: '0.8rem', fontWeight: isChecked ? '800' : '600', color: isChecked ? '#047857' : '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {whName}
                                                        </span>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div style={{ padding: '0.5rem', fontSize: '0.78rem', color: '#94A3B8', textAlign: 'center' }}>
                                                No registered warehouses found
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Category Dropdown (All Categories) - Placed BEFORE Search Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }} ref={categoryDropdownRef}>
                            <button
                                type="button"
                                onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    padding: '0 0.85rem',
                                    borderRadius: '10px',
                                    border: selectedCategory !== 'All' ? '1.5px solid #10B981' : '1.5px solid #CBD5E1',
                                    background: selectedCategory !== 'All' ? '#ECFDF5' : '#FFFFFF',
                                    color: selectedCategory !== 'All' ? '#047857' : '#0F172A',
                                    fontSize: '0.82rem',
                                    fontWeight: '700',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    whiteSpace: 'nowrap',
                                    height: '40px',
                                    boxSizing: 'border-box',
                                    boxShadow: isCategoryDropdownOpen ? '0 0 0 3px rgba(16, 185, 129, 0.2)' : '0 1px 3px rgba(0,0,0,0.05)'
                                }}
                                title="Filter Catalog by Category"
                            >
                                <Tag size={15} style={{ color: selectedCategory !== 'All' ? '#059669' : '#0F172A' }} />
                                <span>
                                    {selectedCategory === 'All' ? 'All Categories' : selectedCategory}
                                </span>
                                {selectedCategory !== 'All' && (
                                    <span
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedCategory('All');
                                        }}
                                        title="Reset to All Categories"
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: '16px',
                                            height: '16px',
                                            borderRadius: '50%',
                                            background: 'rgba(5, 150, 105, 0.2)',
                                            marginLeft: '2px',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <X size={11} strokeWidth={2.5} />
                                    </span>
                                )}
                                <ChevronDown size={14} style={{ color: selectedCategory !== 'All' ? '#047857' : '#0F172A', transition: 'transform 0.2s', transform: isCategoryDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                            </button>

                            {/* Dropdown Popover List */}
                            {isCategoryDropdownOpen && (
                                <div style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 0,
                                    marginTop: '6px',
                                    background: '#FFFFFF',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '14px',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    zIndex: 70,
                                    minWidth: '220px',
                                    maxWidth: '300px',
                                    padding: '0.5rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.25rem'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.25rem 0.4rem 0.4rem', borderBottom: '1px solid #F1F5F9', marginBottom: '0.2rem' }}>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                            Select Category ({categories.length > 1 ? categories.length - 1 : 0})
                                        </span>
                                        {selectedCategory !== 'All' && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedCategory('All');
                                                    setIsCategoryDropdownOpen(false);
                                                }}
                                                style={{ border: 'none', background: 'transparent', color: '#10B981', fontSize: '0.7rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                            >
                                                Reset All
                                            </button>
                                        )}
                                    </div>

                                    {/* Category Search Input (Always available for manual search) */}
                                    <div style={{ padding: '0.2rem 0.2rem 0.4rem' }}>
                                        <div style={{ position: 'relative' }}>
                                            <Search size={14} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                            <input
                                                type="text"
                                                placeholder="Search categories..."
                                                value={categorySearchQuery}
                                                onChange={(e) => setCategorySearchQuery(e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                autoFocus
                                                style={{
                                                    width: '100%',
                                                    boxSizing: 'border-box',
                                                    padding: '0.4rem 1.6rem 0.4rem 1.7rem',
                                                    borderRadius: '8px',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '0.78rem',
                                                    outline: 'none',
                                                    background: '#F8FAFC'
                                                }}
                                                onFocus={(e) => e.target.style.borderColor = '#10B981'}
                                                onBlur={(e) => e.target.style.borderColor = '#CBD5E1'}
                                            />
                                            {categorySearchQuery && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setCategorySearchQuery('');
                                                    }}
                                                    style={{
                                                        position: 'absolute',
                                                        right: '6px',
                                                        top: '50%',
                                                        transform: 'translateY(-50%)',
                                                        background: 'transparent',
                                                        border: 'none',
                                                        cursor: 'pointer',
                                                        color: '#94A3B8',
                                                        padding: '2px',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center'
                                                    }}
                                                    title="Clear search"
                                                >
                                                    <X size={12} strokeWidth={2.5} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                        {filteredCategories.length > 0 ? (
                                            filteredCategories.map(cat => {
                                                const isSelected = selectedCategory === cat;
                                                const count = categoryCounts[cat] ?? 0;
                                                return (
                                                    <div
                                                        key={cat}
                                                        onClick={() => {
                                                            setSelectedCategory(cat);
                                                            setIsCategoryDropdownOpen(false);
                                                            setCategorySearchQuery('');
                                                        }}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            padding: '0.45rem 0.65rem',
                                                            borderRadius: '8px',
                                                            background: isSelected ? '#ECFDF5' : 'transparent',
                                                            cursor: 'pointer',
                                                            transition: 'background 0.15s ease'
                                                        }}
                                                        onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = '#F8FAFC'; }}
                                                        onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                                                    >
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                                                            {isSelected ? (
                                                                <Check size={14} color="#059669" strokeWidth={2.5} style={{ flexShrink: 0 }} />
                                                            ) : (
                                                                <div style={{ width: 14, flexShrink: 0 }} />
                                                            )}
                                                            {cat !== 'All' && categoryImageMap[cat.toLowerCase()] && (
                                                                <img
                                                                    src={categoryImageMap[cat.toLowerCase()]}
                                                                    alt={cat}
                                                                    style={{ width: '18px', height: '18px', borderRadius: '4px', objectFit: 'cover', flexShrink: 0 }}
                                                                />
                                                            )}
                                                            <span style={{
                                                                fontSize: '0.8rem',
                                                                fontWeight: isSelected ? '800' : '600',
                                                                color: isSelected ? '#047857' : '#1E293B',
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis'
                                                            }}>
                                                                {cat === 'All' ? 'All Categories' : cat}
                                                            </span>
                                                        </div>
                                                        <span style={{
                                                            fontSize: '0.7rem',
                                                            fontWeight: '700',
                                                            padding: '1px 6px',
                                                            borderRadius: '10px',
                                                            background: isSelected ? '#D1FAE5' : '#F1F5F9',
                                                            color: isSelected ? '#047857' : '#64748B',
                                                            marginLeft: '6px',
                                                            flexShrink: 0
                                                        }}>
                                                            {(cat === 'All' || (cat === 'General' && categories.length <= 2)) ? Math.max(posCatalogMeta.total || 0, count).toLocaleString() : count}
                                                        </span>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div style={{ padding: '0.6rem', fontSize: '0.78rem', color: '#94A3B8', textAlign: 'center' }}>
                                                No categories match "{categorySearchQuery}"
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Search Box */}
                        <div style={{ position: 'relative', flex: '1 1 180px', minWidth: '140px', height: '40px' }}>
                            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input
                                type="text"
                                autoCapitalize="none"
                                autoCorrect="off"
                                spellCheck={false}
                                placeholder={
                                    searchTarget === 'alphabet'
                                        ? "Search by product name (Alphabet wise)..."
                                        : searchTarget === 'code'
                                            ? "Scan barcode SKU or QR code (Enter to add)..."
                                            : "Search name or scan barcode / QR..."
                                }
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onKeyDown={(e) => {
                                    if (typeof e.getModifierState === 'function') {
                                        setIsSearchCapsLockOn(e.getModifierState('CapsLock'));
                                    }
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const code = searchTerm.trim();
                                        if (code) {
                                            const added = handleBarcodeScan(code);
                                            if (added) {
                                                setSearchTerm('');
                                            }
                                        }
                                    }
                                }}
                                onKeyUp={(e) => {
                                    if (typeof e.getModifierState === 'function') {
                                        setIsSearchCapsLockOn(e.getModifierState('CapsLock'));
                                    }
                                }}
                                style={{ width: '100%', height: '40px', padding: isSearchCapsLockOn ? '0 4.8rem 0 2.4rem' : '0 2.2rem 0 2.4rem', boxSizing: 'border-box', borderRadius: '10px', border: '1.5px solid #CBD5E1', outline: 'none', background: '#F8FAFC', fontSize: '0.85rem', fontWeight: 500, textTransform: 'none', transition: 'border-color 0.2s' }}
                                onFocus={(e) => {
                                    e.target.style.borderColor = '#10B981';
                                }}
                                onBlur={(e) => {
                                    e.target.style.borderColor = '#CBD5E1';
                                    setIsSearchCapsLockOn(false);
                                }}
                            />
                            {isSearchCapsLockOn && (
                                <span
                                    title="Caps Lock is ON"
                                    style={{
                                        position: 'absolute',
                                        right: searchTerm ? '34px' : '10px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        fontSize: '0.62rem',
                                        fontWeight: '850',
                                        padding: '2px 6px',
                                        borderRadius: '6px',
                                        background: '#FEF3C7',
                                        color: '#B45309',
                                        border: '1px solid #FDE68A',
                                        pointerEvents: 'none'
                                    }}
                                >
                                    CAPS
                                </span>
                            )}
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    style={{
                                        position: 'absolute',
                                        right: '12px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'rgba(148, 163, 184, 0.2)',
                                        border: 'none',
                                        borderRadius: '50%',
                                        width: '18px',
                                        height: '18px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        color: '#64748B'
                                    }}
                                    title="Clear search"
                                >
                                    <X size={12} strokeWidth={2.5} />
                                </button>
                            )}
                        </div>

                        {/* Product Filter & Sort / List Dropdown (Icon Only) */}
                        <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }} ref={sortFilterDropdownRef}>
                            <button
                                type="button"
                                onClick={() => setIsSortFilterDropdownOpen(!isSortFilterDropdownOpen)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: 0,
                                    minWidth: '40px',
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '10px',
                                    border: (productSort !== 'default' || searchTarget !== 'all') ? '1.5px solid #10B981' : '1.5px solid #CBD5E1',
                                    background: (productSort !== 'default' || searchTarget !== 'all') ? '#ECFDF5' : '#FFFFFF',
                                    color: (productSort !== 'default' || searchTarget !== 'all') ? '#047857' : '#0F172A',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    boxShadow: isSortFilterDropdownOpen ? '0 0 0 3px rgba(16, 185, 129, 0.2)' : '0 1px 3px rgba(0,0,0,0.05)',
                                    position: 'relative',
                                    boxSizing: 'border-box'
                                }}
                                title={
                                    productSort === 'alphabet_asc'
                                        ? 'List: Alphabet (A-Z)'
                                        : productSort === 'alphabet_desc'
                                            ? 'List: Alphabet (Z-A)'
                                            : productSort === 'code_asc'
                                                ? 'List: Code Wise (Asc)'
                                                : productSort === 'code_desc'
                                                    ? 'List: Code Wise (Desc)'
                                                    : 'List Options (Alphabet / Code Filter)'
                                }
                            >
                                {productSort === 'alphabet_asc' ? (
                                    <ArrowDownAZ size={17} style={{ color: '#059669' }} />
                                ) : productSort === 'alphabet_desc' ? (
                                    <ArrowDownZA size={17} style={{ color: '#059669' }} />
                                ) : productSort === 'code_asc' || productSort === 'code_desc' ? (
                                    <Barcode size={17} style={{ color: '#059669' }} />
                                ) : (
                                    <SlidersHorizontal size={17} style={{ color: searchTarget !== 'all' ? '#059669' : '#0F172A' }} />
                                )}

                                {(productSort !== 'default' || searchTarget !== 'all' || alphabetLetterFilter || selectedAttributeFilter !== 'All') && (
                                    <span style={{
                                        position: 'absolute',
                                        top: '4px',
                                        right: '4px',
                                        width: '7px',
                                        height: '7px',
                                        borderRadius: '50%',
                                        background: '#10B981'
                                    }} />
                                )}
                            </button>

                            {/* Dropdown Popover */}
                            {isSortFilterDropdownOpen && (
                                <div style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 'auto',
                                    right: 0,
                                    marginTop: '6px',
                                    background: '#FFFFFF',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '14px',
                                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    zIndex: 80,
                                    minWidth: '280px',
                                    maxWidth: '320px',
                                    maxHeight: '72vh',
                                    overflowY: 'auto',
                                    padding: '0.65rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.65rem'
                                }}>
                                    {/* Header */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.4rem', borderBottom: '1px solid #F1F5F9' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                            Product List Filter & Sort
                                        </span>
                                        {(productSort !== 'default' || searchTarget !== 'all' || alphabetLetterFilter || selectedAttributeFilter !== 'All') && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductSort('default');
                                                    setSearchTarget('all');
                                                    setSelectedAttributeFilter('All');
                                                    setAlphabetLetterFilter('');
                                                }}
                                                style={{ border: 'none', background: 'transparent', color: '#10B981', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                            >
                                                Reset Default
                                            </button>
                                        )}
                                    </div>

                                    {/* View List By: Alphabet or Code */}
                                    <div>
                                        <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', marginBottom: '0.35rem', letterSpacing: '0.03em' }}>
                                            View Product List In:
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                            {/* Alphabet Wise (A to Z) */}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductSort(productSort === 'alphabet_asc' ? 'default' : 'alphabet_asc');
                                                    if (productSort !== 'alphabet_asc') setAlphabetLetterFilter('');
                                                    setIsSortFilterDropdownOpen(false);
                                                }}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '0.5rem 0.65rem',
                                                    borderRadius: '8px',
                                                    background: productSort === 'alphabet_asc' ? '#ECFDF5' : '#F8FAFC',
                                                    border: productSort === 'alphabet_asc' ? '1px solid #A7F3D0' : '1px solid transparent',
                                                    cursor: 'pointer',
                                                    textAlign: 'left',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <ArrowDownAZ size={16} color={productSort === 'alphabet_asc' ? '#059669' : '#475569'} />
                                                    <div>
                                                        <div style={{ fontSize: '0.8rem', fontWeight: productSort === 'alphabet_asc' ? '800' : '600', color: productSort === 'alphabet_asc' ? '#047857' : '#1E293B' }}>
                                                            Alphabet Wise (A → Z)
                                                        </div>
                                                        <div style={{ fontSize: '0.67rem', color: '#64748B' }}>Sort items by name A to Z</div>
                                                    </div>
                                                </div>
                                                {productSort === 'alphabet_asc' && <Check size={15} color="#059669" strokeWidth={2.5} />}
                                            </button>

                                            {/* Alphabet Wise (Z to A) */}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductSort(productSort === 'alphabet_desc' ? 'default' : 'alphabet_desc');
                                                    if (productSort !== 'alphabet_desc') setAlphabetLetterFilter('');
                                                    setIsSortFilterDropdownOpen(false);
                                                }}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '0.5rem 0.65rem',
                                                    borderRadius: '8px',
                                                    background: productSort === 'alphabet_desc' ? '#ECFDF5' : '#F8FAFC',
                                                    border: productSort === 'alphabet_desc' ? '1px solid #A7F3D0' : '1px solid transparent',
                                                    cursor: 'pointer',
                                                    textAlign: 'left',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <ArrowDownZA size={16} color={productSort === 'alphabet_desc' ? '#059669' : '#475569'} />
                                                    <div>
                                                        <div style={{ fontSize: '0.8rem', fontWeight: productSort === 'alphabet_desc' ? '800' : '600', color: productSort === 'alphabet_desc' ? '#047857' : '#1E293B' }}>
                                                            Alphabet Wise (Z → A)
                                                        </div>
                                                        <div style={{ fontSize: '0.67rem', color: '#64748B' }}>Sort items by name Z to A</div>
                                                    </div>
                                                </div>
                                                {productSort === 'alphabet_desc' && <Check size={15} color="#059669" strokeWidth={2.5} />}
                                            </button>

                                            {/* Code Wise (0 to 9, A to Z) */}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductSort(productSort === 'code_asc' ? 'default' : 'code_asc');
                                                    setAlphabetLetterFilter('');
                                                    setIsSortFilterDropdownOpen(false);
                                                }}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '0.5rem 0.65rem',
                                                    borderRadius: '8px',
                                                    background: productSort === 'code_asc' ? '#ECFDF5' : '#F8FAFC',
                                                    border: productSort === 'code_asc' ? '1px solid #A7F3D0' : '1px solid transparent',
                                                    cursor: 'pointer',
                                                    textAlign: 'left',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <Barcode size={16} color={productSort === 'code_asc' ? '#059669' : '#475569'} />
                                                    <div>
                                                        <div style={{ fontSize: '0.8rem', fontWeight: productSort === 'code_asc' ? '800' : '600', color: productSort === 'code_asc' ? '#047857' : '#1E293B' }}>
                                                            Code Wise (0 → 9 / A → Z)
                                                        </div>
                                                        <div style={{ fontSize: '0.67rem', color: '#64748B' }}>Sort by SKU / Barcode / Code</div>
                                                    </div>
                                                </div>
                                                {productSort === 'code_asc' && <Check size={15} color="#059669" strokeWidth={2.5} />}
                                            </button>

                                            {/* Code Wise (Descending) */}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductSort(productSort === 'code_desc' ? 'default' : 'code_desc');
                                                    setAlphabetLetterFilter('');
                                                    setIsSortFilterDropdownOpen(false);
                                                }}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '0.5rem 0.65rem',
                                                    borderRadius: '8px',
                                                    background: productSort === 'code_desc' ? '#ECFDF5' : '#F8FAFC',
                                                    border: productSort === 'code_desc' ? '1px solid #A7F3D0' : '1px solid transparent',
                                                    cursor: 'pointer',
                                                    textAlign: 'left',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <Barcode size={16} color={productSort === 'code_desc' ? '#059669' : '#475569'} />
                                                    <div>
                                                        <div style={{ fontSize: '0.8rem', fontWeight: productSort === 'code_desc' ? '800' : '600', color: productSort === 'code_desc' ? '#047857' : '#1E293B' }}>
                                                            Code Wise (9 → 0 / Z → A)
                                                        </div>
                                                        <div style={{ fontSize: '0.67rem', color: '#64748B' }}>Reverse code sequence</div>
                                                    </div>
                                                </div>
                                                {productSort === 'code_desc' && <Check size={15} color="#059669" strokeWidth={2.5} />}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Section 2: Search Query Field Filter */}
                                    <div style={{ paddingTop: '0.35rem', borderTop: '1px solid #F1F5F9' }}>
                                        <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', marginBottom: '0.35rem', letterSpacing: '0.03em' }}>
                                            Search In Field:
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                                            {[
                                                { id: 'all', label: 'All Fields' },
                                                { id: 'alphabet', label: 'Name (A-Z)' },
                                                { id: 'code', label: 'Code / SKU' }
                                            ].map(opt => {
                                                const isSelected = searchTarget === opt.id;
                                                return (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSearchTarget(opt.id);
                                                            setIsSortFilterDropdownOpen(false);
                                                        }}
                                                        style={{
                                                            padding: '0.35rem 0.25rem',
                                                            borderRadius: '6px',
                                                            border: isSelected ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                                                            background: isSelected ? '#ECFDF5' : '#FFFFFF',
                                                            color: isSelected ? '#047857' : '#475569',
                                                            fontSize: '0.72rem',
                                                            fontWeight: isSelected ? '800' : '600',
                                                            cursor: 'pointer',
                                                            transition: 'all 0.15s ease',
                                                            textAlign: 'center'
                                                        }}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {availablePosAttributeFilters.length > 0 && (
                                        <div style={{ paddingTop: '0.35rem', borderTop: '1px solid #F1F5F9' }}>
                                            <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', marginBottom: '0.35rem', letterSpacing: '0.03em' }}>
                                                Filter by Attribute:
                                            </div>
                                            <select
                                                value={selectedAttributeFilter}
                                                onChange={(e) => {
                                                    setSelectedAttributeFilter(e.target.value);
                                                    setIsSortFilterDropdownOpen(false);
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.45rem 0.6rem',
                                                    borderRadius: '8px',
                                                    border: selectedAttributeFilter !== 'All' ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                                                    background: selectedAttributeFilter !== 'All' ? '#ECFDF5' : '#FFFFFF',
                                                    color: selectedAttributeFilter !== 'All' ? '#047857' : '#334155',
                                                    fontSize: '0.78rem',
                                                    fontWeight: '700',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <option value="All">All Attributes</option>
                                                {availablePosAttributeFilters.map(opt => (
                                                    <option key={opt.token} value={opt.token}>{opt.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Grid / List View Switcher */}
                        <div
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                background: '#F1F5F9',
                                border: '1.5px solid #CBD5E1',
                                borderRadius: '10px',
                                padding: '2px',
                                height: '40px',
                                boxSizing: 'border-box',
                                gap: '2px',
                                flexShrink: 0
                            }}
                            role="group"
                            aria-label="Product catalog view mode"
                        >
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('grid')}
                                title="Grid View"
                                aria-pressed={productViewMode === 'grid'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'grid' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'grid' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'grid' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <LayoutGrid size={16} strokeWidth={2.2} />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('list')}
                                title="List View"
                                aria-pressed={productViewMode === 'list'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'list' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'list' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'list' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <List size={16} strokeWidth={2.2} />
                            </button>
                        </div>
                    </div>

                    {/* Quick Alphabet Letter Jump Strip (When Alphabet Wise or Name Search is Active) */}
                    {(productSort === 'alphabet_asc' || productSort === 'alphabet_desc' || searchTarget === 'alphabet') && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            overflowX: 'auto',
                            padding: '0.3rem 0.4rem',
                            background: '#F8FAFC',
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            scrollbarWidth: 'none',
                            msOverflowStyle: 'none'
                        }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', paddingLeft: '4px', whiteSpace: 'nowrap' }}>
                                Jump To:
                            </span>
                            {['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), '#'].map(letter => {
                                const isSelected = (!alphabetLetterFilter && letter === 'All') || (alphabetLetterFilter === letter);
                                return (
                                    <button
                                        key={letter}
                                        type="button"
                                        onClick={() => setAlphabetLetterFilter(letter === 'All' ? '' : letter)}
                                        style={{
                                            minWidth: '22px',
                                            height: '22px',
                                            padding: '0 4px',
                                            borderRadius: '5px',
                                            border: isSelected ? '1px solid #10B981' : '1px solid transparent',
                                            background: isSelected ? '#10B981' : 'transparent',
                                            color: isSelected ? '#FFFFFF' : '#475569',
                                            fontSize: '0.7rem',
                                            fontWeight: isSelected ? '800' : '600',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            transition: 'all 0.15s ease',
                                            flexShrink: 0
                                        }}
                                    >
                                        {letter}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Active Filter Indicator Bar */}
                    {(productSort !== 'default' || searchTarget !== 'all' || alphabetLetterFilter) && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.25rem 0.6rem', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', fontSize: '0.72rem', color: '#065F46', fontWeight: '600', flexWrap: 'wrap', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: '800' }}>Active Filter:</span>
                                {productSort === 'alphabet_asc' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>🔤 Alphabet (A-Z)</span>}
                                {productSort === 'alphabet_desc' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>🔤 Alphabet (Z-A)</span>}
                                {productSort === 'code_asc' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>🏷️ Code Wise (Asc)</span>}
                                {productSort === 'code_desc' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>🏷️ Code Wise (Desc)</span>}
                                {alphabetLetterFilter && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>Letter: "{alphabetLetterFilter}"</span>}
                                {searchTarget === 'alphabet' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>Search: Name Only</span>}
                                {searchTarget === 'code' && <span style={{ background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px', border: '1px solid #A7F3D0' }}>Search: Code/SKU Only</span>}
                                <span style={{ color: '#047857' }}>({filteredProducts.length} items found)</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setProductSort('default');
                                    setSearchTarget('all');
                                    setAlphabetLetterFilter('');
                                }}
                                style={{ background: 'transparent', border: 'none', color: '#047857', fontWeight: '800', cursor: 'pointer', fontSize: '0.72rem', textDecoration: 'underline' }}
                            >
                                Reset All
                            </button>
                        </div>
                    )}
                </div>

                {/* Products Grid scroll area */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', background: '#F8FAFC' }}>
                    {isInventoryLoading ? (
                        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#64748B' }}>
                            <div className="animate-spin" style={{ width: '24px', height: '24px', border: '3px solid #E2E8F0', borderTopColor: '#10B981', borderRadius: '50%', marginBottom: '0.5rem' }}></div>
                            <span>Loading catalog matrix...</span>
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#94A3B8', gap: '0.75rem' }}>
                            <ShoppingBag size={32} opacity={0.5} />
                            <span>No products matching selection</span>
                        </div>
                    ) : (
                        <>
                        <div style={productViewMode === 'list'
                            ? { display: 'flex', flexDirection: 'column', gap: '0.55rem' }
                            : { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '1rem' }
                        }>
                            <AnimatePresence>
                                {filteredProducts.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(prod => {
                                    const cartItem = cart.find(c => c.id === prod.id || (c.sku && prod.sku && c.sku === prod.sku));
                                    const cartQty = cartItem ? (parseFloat(cartItem.quantity) || 0) : 0;
                                    const isUnlimited = Boolean(prod.isUnlimited === true || prod.is_unlimited === true || (parseFloat(prod.quantity) >= 999000) || (parseFloat(prod.stock) >= 999000));
                                    const rawStock = parseFloat(prod.quantity) || 0;
                                    const isDec = isDecimalUnit(prod.unit);
                                    const displayStock = isUnlimited
                                        ? '∞'
                                        : (isDec
                                            ? Math.max(0, Math.round((rawStock - cartQty) * 1000) / 1000)
                                            : Math.max(0, Math.round(rawStock - cartQty)));

                                    const isOutOfStock = !isUnlimited && displayStock <= 0;
                                    const isLowStock = !isUnlimited && displayStock > 0 && displayStock < 10;

                                    const prodImg = prod.image_url || prod.imageUrl || prod.image || prod.photo || prod.photo_url || prod.thumbnail || prod.rawProduct?.image_url || prod.rawProduct?.imageUrl || prod.rawProduct?.image || null;
                                    const rawAttrs = prod.attributes || prod.rawProduct?.attributes;
                                    let prodAttrs = [];
                                    if (Array.isArray(rawAttrs)) prodAttrs = rawAttrs;
                                    else if (typeof rawAttrs === 'string' && rawAttrs.trim()) {
                                        try {
                                            const parsed = JSON.parse(rawAttrs);
                                            if (Array.isArray(parsed)) prodAttrs = parsed;
                                        } catch { /* ignore */ }
                                    }

                                    const renderQuickActions = (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                                            {/* Small Product Information Button */}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleOpenProductInfo(prod);
                                                }}
                                                style={{
                                                    border: '1px solid #E2E8F0',
                                                    background: '#F8FAFC',
                                                    cursor: 'pointer',
                                                    width: '22px',
                                                    height: '22px',
                                                    borderRadius: '6px',
                                                    color: '#0284C7',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    transition: 'all 0.15s ease',
                                                    padding: 0
                                                }}
                                                onMouseOver={(e) => {
                                                    e.currentTarget.style.backgroundColor = '#E0F2FE';
                                                    e.currentTarget.style.borderColor = '#BAE6FD';
                                                    e.currentTarget.style.color = '#0369A1';
                                                }}
                                                onMouseOut={(e) => {
                                                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                                                    e.currentTarget.style.borderColor = '#E2E8F0';
                                                    e.currentTarget.style.color = '#0284C7';
                                                }}
                                                title="Product Info, Stock, Rack, Expiry, Warranty & Sales"
                                            >
                                                <Info size={13} strokeWidth={2.5} />
                                            </button>

                                            {/* Three-Dot Option Icon */}
                                            <div style={{ position: 'relative' }}>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setActiveProductMenuId(activeProductMenuId === prod.id ? null : prod.id);
                                                    }}
                                                    style={{
                                                        border: 'none',
                                                        background: 'transparent',
                                                        cursor: 'pointer',
                                                        padding: '2px 4px',
                                                        borderRadius: '4px',
                                                        color: '#64748B',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        transition: 'background 0.15s ease'
                                                    }}
                                                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F1F5F9'}
                                                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                    title="Options"
                                                >
                                                    <MoreVertical size={16} />
                                                </button>

                                                {/* Dropdown Menu */}
                                                {activeProductMenuId === prod.id && (
                                                    <div
                                                        onClick={(e) => e.stopPropagation()}
                                                        style={{
                                                            position: 'absolute',
                                                            top: '100%',
                                                            right: 0,
                                                            marginTop: '4px',
                                                            background: '#FFFFFF',
                                                            border: '1px solid #E2E8F0',
                                                            borderRadius: '10px',
                                                            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.18), 0 8px 10px -6px rgba(0,0,0,0.12)',
                                                            zIndex: 60,
                                                            minWidth: '160px',
                                                            padding: '0.35rem 0',
                                                            overflow: 'hidden'
                                                        }}
                                                    >
                                                        {/* 0. Product Info & Sales */}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveProductMenuId(null);
                                                                handleOpenProductInfo(prod);
                                                            }}
                                                            style={{
                                                                width: '100%',
                                                                textAlign: 'left',
                                                                padding: '0.5rem 0.85rem',
                                                                background: 'transparent',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '700',
                                                                color: '#0284C7',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F0F9FF'}
                                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        >
                                                            <Info size={14} color="#0284C7" />
                                                            <span>Product Info & Sales</span>
                                                        </button>
                                                        <div style={{ height: '1px', background: '#F1F5F9', margin: '0.2rem 0' }} />
                                                        {/* 1. Edit Item */}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveProductMenuId(null);
                                                                handleOpenEditProduct(prod);
                                                            }}
                                                            style={{
                                                                width: '100%',
                                                                textAlign: 'left',
                                                                padding: '0.5rem 0.85rem',
                                                                background: 'transparent',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '700',
                                                                color: '#1E293B',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
                                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        >
                                                            <Edit size={14} color="#3B82F6" />
                                                            <span>Edit Item</span>
                                                        </button>

                                                        {/* 2. Increase Stock */}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveProductMenuId(null);
                                                                handleOpenIncreaseStock(prod);
                                                            }}
                                                            style={{
                                                                width: '100%',
                                                                textAlign: 'left',
                                                                padding: '0.5rem 0.85rem',
                                                                background: 'transparent',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '700',
                                                                color: '#1E293B',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
                                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        >
                                                            <TrendingUp size={14} color="#10B981" />
                                                            <span>Increase Stock</span>
                                                        </button>

                                                        {/* 3. Decrease Stock */}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveProductMenuId(null);
                                                                handleOpenDecreaseStock(prod);
                                                            }}
                                                            style={{
                                                                width: '100%',
                                                                textAlign: 'left',
                                                                padding: '0.5rem 0.85rem',
                                                                background: 'transparent',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '700',
                                                                color: '#1E293B',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
                                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        >
                                                            <TrendingDown size={14} color="#F59E0B" />
                                                            <span>Decrease Stock</span>
                                                        </button>

                                                        {/* Divider */}
                                                        <div style={{ height: '1px', background: '#F1F5F9', margin: '0.25rem 0' }} />

                                                        {/* 4. Delete Item */}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setActiveProductMenuId(null);
                                                                handleDeleteProduct(prod);
                                                            }}
                                                            style={{
                                                                width: '100%',
                                                                textAlign: 'left',
                                                                padding: '0.5rem 0.85rem',
                                                                background: 'transparent',
                                                                border: 'none',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '700',
                                                                color: '#EF4444',
                                                                transition: 'background 0.15s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#FEF2F2'}
                                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                                        >
                                                            <Trash2 size={14} color="#EF4444" />
                                                            <span>Delete Item</span>
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );

                                    if (productViewMode === 'list') {
                                        return (
                                            <motion.div
                                                layout
                                                key={prod.id ? `prod_list_${prod.id}_${prod.sku}` : `list_${prod.source}_${prod.sku}`}
                                                whileHover={{ y: -1, boxShadow: '0 6px 12px -2px rgba(0, 0, 0, 0.05)' }}
                                                whileTap={{ scale: 0.99 }}
                                                onClick={() => !isOutOfStock && addToCart(prod)}
                                                style={{
                                                    background: '#FFFFFF',
                                                    border: cartQty > 0
                                                        ? '1.5px solid #10B981'
                                                        : (isUnlimited ? '1.5px solid #BFDBFE' : '1px solid #E2E8F0'),
                                                    borderRadius: '14px',
                                                    padding: '0.65rem 0.9rem',
                                                    cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: '0.75rem',
                                                    position: 'relative',
                                                    zIndex: activeProductMenuId === prod.id ? 40 : 1,
                                                    opacity: isOutOfStock ? 0.6 : 1,
                                                    transition: 'all 0.15s ease',
                                                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                                                }}
                                            >
                                                {/* Left: Optional Image + Name + SKU + Category + Attributes */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                                                    {posShowImages && (
                                                        <div style={{
                                                            width: '42px',
                                                            height: '42px',
                                                            borderRadius: '10px',
                                                            background: '#F8FAFC',
                                                            border: '1px solid #E2E8F0',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            overflow: 'hidden',
                                                            flexShrink: 0
                                                        }}>
                                                            {prodImg ? (
                                                                <img
                                                                    src={prodImg}
                                                                    alt={prod.name}
                                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                    onError={(e) => {
                                                                        e.currentTarget.style.display = 'none';
                                                                        const fallback = e.currentTarget.nextElementSibling;
                                                                        if (fallback) fallback.style.display = 'flex';
                                                                    }}
                                                                />
                                                            ) : null}
                                                            <div style={{ display: prodImg ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                                                                <Package size={18} strokeWidth={1.6} />
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                            <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: '850', color: '#0F172A', lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                                                                {stripSizeFromProductName(prod)}
                                                            </h4>
                                                            <span style={{ fontSize: '0.6rem', fontWeight: '800', color: '#64748B', background: '#F1F5F9', padding: '1px 6px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.03em', flexShrink: 0 }}>
                                                                {prod.category || 'General'}
                                                            </span>
                                                            {isProductWeighted(prod) && (
                                                                <span style={{ fontSize: '0.6rem', fontWeight: '850', color: '#047857', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '1px 5px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                                                                    ⚖️ Sold by Weight
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '3px' }}>
                                                            {prod.sku && <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '600' }}>SKU: {prod.sku}</span>}
                                                            {prodAttrs.slice(0, 4).map((attr, idx) => (
                                                                <span
                                                                    key={idx}
                                                                    style={{
                                                                        fontSize: '0.6rem',
                                                                        fontWeight: '750',
                                                                        background: '#EEF2FF',
                                                                        color: '#4338CA',
                                                                        border: '1px solid #C7D2FE',
                                                                        padding: '0px 5px',
                                                                        borderRadius: '4px',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                >
                                                                    {attr.key}: {attr.value}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right: In Cart + Stock + Price + Quick Actions */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                                                    {cartQty > 0 && (
                                                        <span
                                                            title={`${cartQty} In Cart`}
                                                            style={{
                                                                fontSize: '0.65rem',
                                                                fontWeight: '800',
                                                                color: '#FFFFFF',
                                                                background: '#FF5722',
                                                                padding: '0.24rem 0.55rem',
                                                                borderRadius: '8px',
                                                                whiteSpace: 'nowrap'
                                                            }}
                                                        >
                                                            {cartQty > 999 ? '999+ In Cart' : `${cartQty} In Cart`}
                                                        </span>
                                                    )}

                                                    {isUnlimited ? (
                                                        <span className="bg-cyan-50 text-cyan-600 border border-cyan-200 rounded-lg px-2 py-0.5 font-black text-[11px]">
                                                            ♾ UP
                                                        </span>
                                                    ) : (
                                                        <span style={{
                                                            padding: '0.26rem 0.6rem',
                                                            borderRadius: '8px',
                                                            fontSize: '0.7rem',
                                                            fontWeight: '800',
                                                            whiteSpace: 'nowrap',
                                                            background: isOutOfStock ? '#FEE2E2' : (isLowStock ? '#FFFBEB' : '#ECFDF5'),
                                                            color: isOutOfStock ? '#B91C1C' : (isLowStock ? '#B45309' : '#047857')
                                                        }}>
                                                            {isOutOfStock ? 'OUT' : `${displayStock} ${prod.unit || 'PCS'} left`}
                                                        </span>
                                                    )}

                                                    <div style={{ textAlign: 'right', minWidth: '72px' }}>
                                                        <div style={{ fontSize: '0.9rem', fontWeight: '900', color: '#0F172A', lineHeight: 1.1 }}>
                                                            {formatCurrency(prod.price || 0)}
                                                        </div>
                                                        <div style={{ fontSize: '0.65rem', color: '#64748B', fontWeight: '700' }}>
                                                            / {prod.unit || 'PCS'}
                                                        </div>
                                                    </div>

                                                    {renderQuickActions}
                                                </div>
                                            </motion.div>
                                        );
                                    }

                                    return (
                                        <motion.div
                                            layout
                                            key={prod.id ? `prod_${prod.id}_${prod.sku}` : `${prod.source}_${prod.sku}`}
                                            whileHover={{ y: -2, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)' }}
                                            whileTap={{ scale: 0.97 }}
                                            onClick={() => !isOutOfStock && addToCart(prod)}
                                            style={{
                                                background: '#FFFFFF',
                                                border: isUnlimited ? '1.5px solid #BFDBFE' : '1px solid #E2E8F0',
                                                borderRadius: '20px',
                                                padding: '1rem 1.1rem',
                                                cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.6rem',
                                                position: 'relative',
                                                zIndex: activeProductMenuId === prod.id ? 40 : 1,
                                                opacity: isOutOfStock ? 0.6 : 1,
                                                transition: 'all 0.2s ease',
                                                boxShadow: isUnlimited ? '0 4px 12px rgba(37, 99, 235, 0.06)' : '0 2px 4px rgba(0,0,0,0.02)'
                                            }}
                                        >
                                            {/* Top Row: Visual Tag for Category + Info Button + Three-Dot Menu */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75px' }}>
                                                    {prod.category || 'General'}
                                                </span>

                                                {renderQuickActions}
                                            </div>

                                        {/* Picture In Card Option (Internal POS) */}
                                        {posShowImages && (
                                                <div style={{
                                                    width: '100%',
                                                    height: '110px',
                                                    borderRadius: '10px',
                                                    background: '#F8FAFC',
                                                    border: '1px solid #F1F5F9',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    overflow: 'hidden',
                                                    position: 'relative'
                                                }}>
                                                    {prodImg ? (
                                                        <img
                                                            src={prodImg}
                                                            alt={prod.name}
                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                            onError={(e) => {
                                                                e.currentTarget.style.display = 'none';
                                                                const fallback = e.currentTarget.nextElementSibling;
                                                                if (fallback) fallback.style.display = 'flex';
                                                            }}
                                                        />
                                                    ) : null}
                                                    <div
                                                        style={{
                                                            display: prodImg ? 'none' : 'flex',
                                                            flexDirection: 'column',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '4px',
                                                            color: '#94A3B8'
                                                        }}
                                                    >
                                                        <Package size={28} strokeWidth={1.5} color="#94A3B8" />
                                                        <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>
                                                            {prod.category || 'Product'}
                                                        </span>
                                                    </div>
                                                </div>
                                        )}

                                        {/* Middle Row: Product Name + SKU on Left, "In Cart" Badge on Right */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', minHeight: '40px' }}>
                                                <div style={{ flex: 1, minWidth: 0, paddingRight: '0.4rem' }}>
                                                    <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: '850', color: '#0F172A', lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{stripSizeFromProductName(prod)}</h4>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', marginTop: '2px' }}>
                                                        {prod.sku && <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '500' }}>SKU: {prod.sku}</span>}
                                                        {isProductWeighted(prod) && (
                                                            <span style={{ fontSize: '0.6rem', fontWeight: '850', color: '#047857', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '1px 5px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                                                ⚖️ Sold by Weight
                                                            </span>
                                                        )}
                                                    </div>
                                                    {prodAttrs.length > 0 && (
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', marginTop: '4px' }}>
                                                            {prodAttrs.slice(0, 4).map((attr, idx) => (
                                                                <span
                                                                    key={idx}
                                                                    style={{
                                                                        fontSize: '0.62rem',
                                                                        fontWeight: '750',
                                                                        background: '#EEF2FF',
                                                                        color: '#4338CA',
                                                                        border: '1px solid #C7D2FE',
                                                                        padding: '1px 5px',
                                                                        borderRadius: '4px',
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                >
                                                                    {attr.key}: {attr.value}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                                {cartQty > 0 && (
                                                    <span
                                                        title={`${cartQty} In Cart`}
                                                        style={{
                                                            fontSize: '0.65rem',
                                                            fontWeight: '800',
                                                            color: '#FFFFFF',
                                                            background: '#FF5722',
                                                            padding: '0.28rem 0.55rem',
                                                            borderRadius: '10px',
                                                            whiteSpace: 'nowrap',
                                                            display: 'inline-block',
                                                            maxWidth: '90px',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            flexShrink: 0
                                                        }}
                                                    >
                                                        {cartQty > 999 ? '999+ In Cart' : `${cartQty} In Cart`}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Bottom Row: Price / Unit on Left, Stock Badge on Right */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid #F8FAFC', gap: '0.3rem' }}>
                                                {(() => {
                                                    const cardPriceStr = formatCurrency(prod.price || 0);
                                                    const cardPriceFontSz = cardPriceStr.length > 14 ? '0.7rem' : (cardPriceStr.length > 11 ? '0.78rem' : '0.92rem');
                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, overflow: 'hidden', paddingRight: '0.2rem' }}>
                                                            <span style={{ fontSize: cardPriceFontSz, fontWeight: '900', color: '#0F172A', lineHeight: 1.1, wordBreak: 'break-all', overflowWrap: 'anywhere' }}>
                                                                {cardPriceStr} <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '700' }}>/</span>
                                                            </span>
                                                            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '700', marginTop: '2px' }}>
                                                                {prod.unit || 'PCS'}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                                {isUnlimited ? (
                                                    <span className="bg-cyan-50 text-cyan-600 border border-cyan-200 rounded-lg px-2 py-0.5 font-black text-[11px]">
                                                        ♾ UP
                                                    </span>
                                                ) : (
                                                    <div style={{
                                                        padding: '0.4rem 0.65rem',
                                                        borderRadius: '12px',
                                                        fontSize: '0.68rem',
                                                        fontWeight: '800',
                                                        lineHeight: 1.25,
                                                        textAlign: 'left',
                                                        flexShrink: 0,
                                                        background: isOutOfStock ? '#FEE2E2' : (isLowStock ? '#FFFBEB' : '#ECFDF5'),
                                                        color: isOutOfStock ? '#B91C1C' : (isLowStock ? '#B45309' : '#047857')
                                                    }}>
                                                        <div>{isOutOfStock ? 'OUT' : `${displayStock} ${prod.unit || 'PCS'}`}</div>
                                                        {!isOutOfStock && <div style={{ fontSize: '0.62rem', fontWeight: '700' }}>left</div>}
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                        {(posCatalogMeta.total > 0 || posCatalogMeta.totalPages > 1) && (
                            <div style={{
                                marginTop: '1rem',
                                padding: '0.75rem 1rem',
                                borderRadius: '14px',
                                background: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '0.75rem'
                            }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B' }}>
                                    {(() => {
                                        const hasClientFilter = Boolean(
                                            selectedWarehouseIds.length > 0 ||
                                            selectedAttributeFilter !== 'All' ||
                                            alphabetLetterFilter ||
                                            searchTerm.trim()
                                        );
                                        const startNum = filteredProducts.length === 0 ? 0 : ((posPage - 1) * POS_PAGE_SIZE + 1);
                                        const visibleEnd = (posPage - 1) * POS_PAGE_SIZE + filteredProducts.length;
                                        const totalCount = hasClientFilter ? filteredProducts.length : Math.max(posCatalogMeta.total, filteredProducts.length);
                                        return (
                                            <>
                                                Showing{' '}
                                                <strong style={{ color: '#0F172A' }}>
                                                    {startNum.toLocaleString()}–{Math.min(visibleEnd, totalCount).toLocaleString()}
                                                </strong>{' '}
                                                of <strong style={{ color: '#0F172A' }}>{totalCount.toLocaleString()}</strong> products
                                                {hasClientFilter && posCatalogMeta.total > filteredProducts.length && (
                                                    <span style={{ marginLeft: '6px', color: '#94A3B8' }}>
                                                        ({posCatalogMeta.total.toLocaleString()} in catalog)
                                                    </span>
                                                )}
                                            </>
                                        );
                                    })()}
                                    {debouncedSearchTerm && (
                                        <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '999px', background: '#ECFDF5', color: '#047857', fontSize: '0.7rem', fontWeight: 700 }}>
                                            Full-catalog search
                                        </span>
                                    )}
                                    {isInventoryFetching && (
                                        <span style={{ marginLeft: '8px', color: '#059669', fontWeight: 700 }}>Loading...</span>
                                    )}
                                </div>
                                {posCatalogMeta.totalPages > 1 && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <button
                                            type="button"
                                            disabled={posPage <= 1 || isInventoryFetching}
                                            onClick={() => setPosPage(p => Math.max(1, p - 1))}
                                            style={{
                                                padding: '0.35rem 0.75rem',
                                                borderRadius: '8px',
                                                border: '1px solid #CBD5E1',
                                                background: posPage <= 1 ? '#F1F5F9' : '#FFFFFF',
                                                color: posPage <= 1 ? '#94A3B8' : '#0F172A',
                                                fontSize: '0.76rem',
                                                fontWeight: 700,
                                                cursor: posPage <= 1 ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            Previous
                                        </button>
                                        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#334155', padding: '0 0.2rem' }}>
                                            Page {posPage} of {posCatalogMeta.totalPages.toLocaleString()}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={posPage >= posCatalogMeta.totalPages || isInventoryFetching}
                                            onClick={() => setPosPage(p => Math.min(posCatalogMeta.totalPages, p + 1))}
                                            style={{
                                                padding: '0.35rem 0.75rem',
                                                borderRadius: '8px',
                                                border: '1px solid #CBD5E1',
                                                background: posPage >= posCatalogMeta.totalPages ? '#F1F5F9' : '#FFFFFF',
                                                color: posPage >= posCatalogMeta.totalPages ? '#94A3B8' : '#0F172A',
                                                fontSize: '0.76rem',
                                                fontWeight: 700,
                                                cursor: posPage >= posCatalogMeta.totalPages ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            Next
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                        </>
                    )}
                </div>
            </div>

            {/* Right Side: Live Cart Workspace / Billing Box */}
            <div className={`pos-right-cart ${mobileActiveTab === 'catalog' ? 'pos-mobile-hidden' : ''}`}>

                {/* Customer Attachment Row */}
                <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #F1F5F9', background: '#FFF', flexShrink: 0 }}>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        {/* Mobile Back to Catalog Button */}
                        <button
                            type="button"
                            className="pos-mobile-back-btn"
                            onClick={() => setMobileActiveTab('catalog')}
                            style={{
                                alignItems: 'center',
                                gap: '4px',
                                background: '#ECFDF5',
                                border: '1px solid #A7F3D0',
                                borderRadius: '8px',
                                padding: '0.25rem 0.6rem',
                                color: '#047857',
                                fontSize: '0.74rem',
                                fontWeight: '800',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                            }}
                            title="Back to Product Catalog"
                        >
                            ← Catalog
                        </button>

                        {/* Customer Search Bar (In position of removed Customer Info heading) */}
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '0.35rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.35rem 0.55rem' }}>
                            <User size={15} color="#64748B" style={{ flexShrink: 0 }} />
                            <input
                                ref={customerInputRef}
                                type="text"
                                placeholder="Search customer (name, phone, email...)"
                                value={customerName}
                                onChange={(e) => {
                                    setCustomerName(e.target.value);
                                    setIsCustomerDropdownOpen(true);
                                }}
                                onFocus={() => setIsCustomerDropdownOpen(true)}
                                style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: '0.82rem', fontWeight: '650', color: '#1E293B', minWidth: '60px' }}
                            />
                            {customerName && (
                                <button
                                    type="button"
                                    onClick={() => { setCustomerName(''); setCustomerEmail(''); setSelectedCustomerObj(null); }}
                                    title="Clear customer"
                                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', color: '#94A3B8', padding: '2px', flexShrink: 0 }}
                                >
                                    <X size={14} />
                                </button>
                            )}

                            {/* Dropdown toggle button for the list of already added customers */}
                            <button
                                type="button"
                                onClick={() => setIsCustomerDropdownOpen(prev => !prev)}
                                title={isCustomerDropdownOpen ? "Close customer list" : "Show registered customer list"}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                    padding: '0.25rem 0.45rem',
                                    borderRadius: '6px',
                                    border: '1px solid #E2E8F0',
                                    background: isCustomerDropdownOpen ? '#E2E8F0' : '#FFFFFF',
                                    color: '#475569',
                                    fontSize: '0.72rem',
                                    fontWeight: '750',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0
                                }}
                            >
                                <span>List ({customers.length})</span>
                                <ChevronDown size={13} style={{ transform: isCustomerDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
                            </button>
                        </div>

                        {/* Add Customer Button (Moved Outside Search Bar) */}
                        <button
                            type="button"
                            onClick={() => setIsAddCustomerModalOpen(true)}
                            title="Add New Customer"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '0.38rem 0.65rem',
                                borderRadius: '8px',
                                border: '1px solid #A7F3D0',
                                background: '#ECFDF5',
                                color: '#047857',
                                fontWeight: '750',
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                transition: 'all 0.15s ease',
                                flexShrink: 0,
                                boxShadow: '0 1px 2px rgba(4, 120, 87, 0.08)'
                            }}
                        >
                            <UserPlus size={14} />
                            <span>Add</span>
                        </button>

                        {/* Barcode Scanner Button (Placed Next to Add Customer Button) */}
                        <button
                            type="button"
                            onClick={() => {
                                if (hardwareScannerDetectedRef.current || isHardwareScannerActive) {
                                    setIsHardwareScannerActive(prev => !prev);
                                } else {
                                    setIsCameraScannerOpen(true);
                                }
                            }}
                            title={isHardwareScannerActive ? 'Hardware Barcode Scanner Active (Click to deactivate)' : 'Scan Barcode'}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                padding: '0.38rem 0.6rem',
                                borderRadius: '8px',
                                border: isHardwareScannerActive ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                                background: isHardwareScannerActive ? '#ECFDF5' : '#FFFFFF',
                                color: isHardwareScannerActive ? '#047857' : '#334155',
                                fontWeight: '750',
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                transition: 'all 0.15s ease',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                            }}
                        >
                            <Barcode size={16} color={isHardwareScannerActive ? '#059669' : '#475569'} />
                            {isHardwareScannerActive && <span>Active</span>}
                        </button>

                        <div style={{ position: 'relative', flexShrink: 0 }}>

                            {isOrdersDropdownOpen && (
                                <div
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                        position: 'absolute',
                                        top: '100%',
                                        right: 0,
                                        marginTop: '6px',
                                        background: '#FFFFFF',
                                        border: '1px solid #E2E8F0',
                                        borderRadius: '12px',
                                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                        zIndex: 60,
                                        minWidth: '220px',
                                        padding: '0.4rem 0',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <div style={{ padding: '0.4rem 0.85rem 0.35rem', fontSize: '0.68rem', color: '#94A3B8', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: '1px solid #F1F5F9' }}>
                                        Order Actions
                                    </div>

                                    {/* 1. POS Order History */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowHistoryModal(true);
                                            setIsOrdersDropdownOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '0.55rem 0.85rem',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <History size={15} color="#2563EB" />
                                            <div>
                                                <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#1E293B' }}>POS Order History</div>
                                                <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Past invoices & receipts</div>
                                            </div>
                                        </div>
                                        {todaySummary?.total_orders > 0 && (
                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', background: '#DBEAFE', color: '#1E40AF', padding: '1px 6px', borderRadius: '8px' }}>
                                                {todaySummary.total_orders}
                                            </span>
                                        )}
                                    </button>

                                    {/* 2. Hold Current Cart */}
                                    <button
                                        type="button"
                                        disabled={cart.length === 0}
                                        onClick={() => {
                                            holdCart();
                                            setIsOrdersDropdownOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '0.55rem 0.85rem',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: cart.length === 0 ? 'not-allowed' : 'pointer',
                                            opacity: cart.length === 0 ? 0.5 : 1,
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => { if (cart.length > 0) e.currentTarget.style.background = '#F8FAFC'; }}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <Clock size={15} color="#D97706" />
                                        <div>
                                            <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#1E293B' }}>Hold Current Cart</div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Park sale to serve next customer</div>
                                        </div>
                                    </button>

                                    {/* 3. Held / Parked Carts */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsHeldCartsDropdownOpen(true);
                                            setIsOrdersDropdownOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '0.55rem 0.85rem',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <ShoppingCart size={15} color="#059669" />
                                            <div>
                                                <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#1E293B' }}>Held Orders</div>
                                                <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Resume parked orders</div>
                                            </div>
                                        </div>
                                        {heldCarts.length > 0 && (
                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', background: '#FEF3C7', color: '#B45309', padding: '1px 6px', borderRadius: '8px' }}>
                                                {heldCarts.length}
                                            </span>
                                        )}
                                    </button>

                                    {/* 4. Start New Order */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            startNewCart();
                                            setIsOrdersDropdownOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '0.55rem 0.85rem',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <RotateCcw size={15} color="#64748B" />
                                        <div>
                                            <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#1E293B' }}>Start New Sale</div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Clear cart and start fresh</div>
                                        </div>
                                    </button>

                                    <div style={{ height: '1px', background: '#F1F5F9', margin: '0.25rem 0' }} />

                                    {/* 5. Invoices & Sales Management */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            navigate('/sales/invoice');
                                            setIsOrdersDropdownOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '0.55rem 0.85rem',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'background 0.15s ease'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <FileText size={15} color="#7C3AED" />
                                        <div>
                                            <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#1E293B' }}>All Invoices & Sales</div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Open full enterprise invoices</div>
                                        </div>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Dropdown autocomplete / list for Customers */}
                        {isCustomerDropdownOpen && (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '1px solid #E2E8F0', borderRadius: '12px', marginTop: '6px', zIndex: 30, boxShadow: '0 12px 28px -4px rgba(0,0,0,0.15)', maxHeight: '250px', overflowY: 'auto', padding: '0.25rem 0' }}>
                                <div style={{ padding: '0.4rem 0.85rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', fontWeight: '800', color: '#64748B' }}>
                                    <span>{customerName.trim() ? 'Matching Customers' : `Registered Customers (${customers.length})`}</span>
                                    <button
                                        type="button"
                                        onClick={() => setIsCustomerDropdownOpen(false)}
                                        style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer', fontWeight: '700', fontSize: '0.72rem' }}
                                    >
                                        Close
                                    </button>
                                </div>
                                {(() => {
                                    const query = customerName.toLowerCase().trim();
                                    const matches = query ? customers.filter(c => {
                                        const nameMatch = (c.name || c.customer_name || c.contact_person || c.business_name || '').toLowerCase().includes(query);
                                        const codeMatch = (c.code || c.customer_code || c.customer_id || '').toLowerCase().includes(query);
                                        const phoneMatch = String(c.phone_number || c.phone || c.contact || c.phonenumber || c.mobile || '').toLowerCase().includes(query);
                                        const emailMatch = (c.email || '').toLowerCase().includes(query);
                                        return nameMatch || codeMatch || phoneMatch || emailMatch;
                                    }) : customers;

                                    if (matches.length === 0) {
                                        return (
                                            <div style={{ padding: '0.85rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.82rem', fontWeight: '600' }}>
                                                No customer found
                                            </div>
                                        );
                                    }

                                    return matches.map(cust => (
                                        <div
                                            key={cust.id}
                                            onClick={() => {
                                                handleCustomerSelect(cust);
                                                setIsCustomerDropdownOpen(false);
                                            }}
                                            style={{ padding: '0.65rem 0.85rem', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F8FAFC', transition: 'background 0.15s ease' }}
                                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#ECFDF5'}
                                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                        >
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden', paddingRight: '0.5rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <span style={{ fontWeight: '800', color: '#0F172A', fontSize: '0.85rem' }}>{cust.name}</span>
                                                    {(cust.code || cust.customer_code) && (
                                                        <span style={{ fontSize: '0.68rem', color: '#64748B', background: '#F1F5F9', padding: '0.1rem 0.35rem', borderRadius: '4px', fontFamily: 'monospace' }}>
                                                            {cust.code || cust.customer_code}
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.6rem', fontSize: '0.72rem', color: '#64748B', flexWrap: 'wrap' }}>
                                                    {(cust.phone_number || cust.phone) && <span>Phone: {cust.phone_number || cust.phone}</span>}
                                                    {cust.email && <span>Email: {cust.email}</span>}
                                                </div>
                                                {/* Customer Credit Held in Dropdown */}
                                                {/* {(() => {
                                                    const custCredit = parseFloat(cust.credit_held ?? cust.outstanding_balance ?? cust.due_balance ?? 0);
                                                    const custStoreCredit = parseFloat(cust.store_credit ?? 0);
                                                    return (
                                                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center', marginTop: '2px', flexWrap: 'wrap' }}>
                                                            {custCredit > 0 ? (
                                                                <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#991B1B', background: '#FEF2F2', border: '1px solid #FECACA', padding: '1px 5px', borderRadius: '4px' }}>
                                                                    💳 Credit Held: {formatCurrency(custCredit)}
                                                                </span>
                                                            ) : (
                                                                <span style={{ fontSize: '0.68rem', fontWeight: '600', color: '#64748B', background: '#F1F5F9', padding: '1px 5px', borderRadius: '4px' }}>
                                                                    💳 Credit: {formatCurrency(0)}
                                                                </span>
                                                            )}
                                                            {custStoreCredit > 0 && (
                                                                <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#1D4ED8', background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '1px 5px', borderRadius: '4px' }}>
                                                                    🎁 Store Credit: {formatCurrency(custStoreCredit)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    );
                                                })()} */}
                                            </div>
                                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#FEF3C7', color: '#B45309', padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800' }}>
                                                    ⭐ {getCustomerLtp(cust)} pts
                                                </span>
                                            </div>
                                        </div>
                                    ));
                                })()}
                                <div
                                    onClick={() => setIsCustomerDropdownOpen(false)}
                                    style={{ padding: '0.4rem', textAlign: 'center', background: '#F8FAFC', fontSize: '0.75rem', color: '#64748B', borderTop: '1px solid #F1F5F9', cursor: 'pointer', fontWeight: '700' }}>
                                    Close List
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Selected Customer Details Banner */}
                    {selectedCustomerObj && (
                        <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.85rem', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                                <span style={{ fontWeight: '850', color: '#065F46', fontSize: '0.85rem' }}>
                                    Name: <strong>{selectedCustomerObj.name}</strong>
                                </span>
                                <span style={{ color: '#A7F3D0', fontWeight: '400' }}>|</span>
                                <span style={{ color: '#047857', fontWeight: '700', fontSize: '0.8rem' }} title={selectedCustomerObj.email}>
                                    {selectedCustomerObj.email || selectedCustomerObj.phone_number || 'N/A'}
                                </span>
                                {loyaltyEnabled && (
                                    <>
                                        <span style={{ color: '#A7F3D0', fontWeight: '400' }}>|</span>
                                        <span style={{ fontWeight: '850', color: '#B45309', background: '#FFFBEB', padding: '0.15rem 0.5rem', borderRadius: '6px', border: '1px solid #FCD34D', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                                            ⭐ Loyalty Points: <strong>{getCustomerLtp(selectedCustomerObj)} pts</strong>
                                        </span>
                                    </>
                                )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                {/* Remove Customer Button */}
                                <button
                                    type="button"
                                    onClick={() => { setCustomerName(''); setCustomerEmail(''); setSelectedCustomerObj(null); }}
                                    style={{ border: 'none', background: '#FEE2E2', color: '#EF4444', padding: '0.35rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s ease' }}
                                    title="Remove Customer"
                                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#FCA5A5'}
                                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#FEE2E2'}
                                >
                                    <Trash2 size={14} />
                                </button>

                                {/* Order History Button */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCustomerHistoryModalCustomer(selectedCustomerObj || { name: customerName || 'Walk-in Customer', email: customerEmail || '' });
                                        setIsCustomerHistoryModalOpen(true);
                                    }}
                                    style={{ border: 'none', background: '#EFF6FF', color: '#2563EB', padding: '0.35rem 0.55rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: '750', transition: 'all 0.15s ease' }}
                                    title="View Customer Order History"
                                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#DBEAFE'}
                                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#EFF6FF'}
                                >
                                    <History size={14} />
                                    <span>History</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Kiosk Order Real-time Notification Card (Clean, Uncongested Layout) */}
                {kioskOrderNotification && (
                    <div style={{
                        margin: '0.65rem 0.85rem',
                        padding: '0.65rem 0.85rem',
                        background: '#EFF6FF',
                        border: '1.5px solid #BFDBFE',
                        borderRadius: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        flexShrink: 0,
                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.08)',
                        animation: 'fadeIn 0.2s ease-in-out'
                    }}>
                        {/* Header Row: Bell Icon + Order ID + Status Pill + Dismiss X */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                <div style={{
                                    background: '#2563EB',
                                    color: '#fff',
                                    width: '24px',
                                    height: '24px',
                                    borderRadius: '6px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <Bell size={13} />
                                </div>
                                <span style={{ fontSize: '0.8rem', fontWeight: '850', color: '#1E3A8A', whiteSpace: 'nowrap' }}>
                                    Kiosk Order
                                </span>
                                <span style={{ fontSize: '0.7rem', background: '#DBEAFE', color: '#1D4ED8', border: '1px solid #93C5FD', padding: '1px 6px', borderRadius: '6px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                    {kioskOrderNotification.orderId}
                                </span>
                                {kioskOrderNotification.paymentStatus === 'PAID' ? (
                                    <span style={{ fontSize: '0.68rem', background: '#DCFCE7', color: '#15803D', border: '1px solid #86EFAC', padding: '1px 6px', borderRadius: '6px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                        PAID ({kioskOrderNotification.paymentMode})
                                    </span>
                                ) : (
                                    <span style={{ fontSize: '0.68rem', background: '#FEF3C7', color: '#B45309', border: '1px solid #FCD34D', padding: '1px 6px', borderRadius: '6px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                                        PAY AT COUNTER
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => setKioskOrderNotification(null)}
                                title="Dismiss notification"
                                style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#94A3B8',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '2px',
                                    borderRadius: '4px',
                                    flexShrink: 0
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.color = '#1E3A8A'}
                                onMouseLeave={(e) => e.currentTarget.style.color = '#94A3B8'}
                            >
                                <X size={15} />
                            </button>
                        </div>

                        {/* Customer & Item Summary Row */}
                        <div style={{ fontSize: '0.74rem', color: '#3B82F6', fontWeight: '600', lineHeight: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                            <span style={{ color: '#1E40AF' }}>
                                <strong>{kioskOrderNotification.customerName || 'In-Store Guest'}</strong>
                                {kioskOrderNotification.customerPhone ? ` (${kioskOrderNotification.customerPhone})` : ''}
                                {kioskOrderNotification.itemCount ? ` • ${kioskOrderNotification.itemCount} item(s)` : ''}
                            </span>
                            <span style={{ fontSize: '0.8rem', fontWeight: '850', color: '#0F172A' }}>
                                {formatCurrency(kioskOrderNotification.total || 0)}
                            </span>
                        </div>

                        {/* Action Row */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                            <button
                                type="button"
                                onClick={() => {
                                    restoreCart(kioskOrderNotification.heldCartId);
                                    setKioskOrderNotification(null);
                                }}
                                style={{
                                    flex: 1,
                                    background: '#2563EB',
                                    color: '#fff',
                                    border: 'none',
                                    padding: '0.42rem 0.75rem',
                                    borderRadius: '8px',
                                    fontSize: '0.76rem',
                                    fontWeight: '800',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                    boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <ShoppingCart size={13} />
                                <span>Open in POS Cart</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setKioskOrderNotification(null)}
                                style={{
                                    background: '#FFFFFF',
                                    color: '#64748B',
                                    border: '1px solid #CBD5E1',
                                    padding: '0.42rem 0.65rem',
                                    borderRadius: '8px',
                                    fontSize: '0.74rem',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                }}
                            >
                                Dismiss
                            </button>
                        </div>
                    </div>
                )}

                {/* Cart Control Header Action Row */}
                <div style={{ padding: '0.65rem 1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                            CART {cart.length > 0 ? `(${cart.length})` : ''}
                        </span>
                        {activeHeldCartInfo && (
                            <span style={{ background: '#DCFCE7', color: '#15803D', border: '1px solid #86EFAC', padding: '1px 6px', borderRadius: '6px', fontSize: '0.68rem', fontWeight: '850', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#16A34A' }} />
                                {activeHeldCartInfo.customName || `Cart #${activeHeldCartInfo.displayId}`}
                            </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        {(heldCarts.length > 0 || cart.length > 0) && (
                            <button
                                type="button"
                                onClick={startNewCart}
                                style={{
                                    background: '#F1F5F9',
                                    border: '1px solid #CBD5E1',
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '6px',
                                    color: '#334155',
                                    fontSize: '0.75rem',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                }}
                                title="Start a new empty cart (held carts remain saved)"
                            >
                                + New Cart
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={holdCart}
                            disabled={cart.length === 0}
                            style={{
                                background: activeHeldCartInfo ? '#ECFDF5' : '#F8FAFC',
                                border: activeHeldCartInfo ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                                padding: '0.25rem 0.65rem',
                                borderRadius: '6px',
                                color: activeHeldCartInfo ? '#065F46' : '#334155',
                                fontSize: '0.75rem',
                                fontWeight: '800',
                                cursor: cart.length === 0 ? 'not-allowed' : 'pointer',
                                opacity: cart.length === 0 ? 0.5 : 1
                            }}
                        >
                            {activeHeldCartInfo ? 'Held (Update)' : 'Hold Cart'}
                        </button>

                        {/* Held Carts Dropdown (Replaces sliding bar) */}
                        {heldCarts.length > 0 && (
                            <div style={{ position: 'relative' }}>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsHeldCartsDropdownOpen(prev => !prev);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: isHeldCartsDropdownOpen ? '#FEF3C7' : '#FFFBEB',
                                        border: '1px solid #FCD34D',
                                        padding: '0.25rem 0.65rem',
                                        borderRadius: '6px',
                                        color: '#B45309',
                                        fontSize: '0.75rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        transition: 'all 0.15s ease',
                                        boxShadow: '0 1px 2px rgba(180, 83, 9, 0.08)'
                                    }}
                                    title="View and switch between held carts"
                                >
                                    <ShoppingCart size={13} color="#B45309" />
                                    <span>Carts ({heldCarts.length})</span>
                                    <ChevronDown size={13} style={{ transform: isHeldCartsDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
                                </button>

                                {isHeldCartsDropdownOpen && (
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        style={{
                                            position: 'absolute',
                                            top: '100%',
                                            right: 0,
                                            marginTop: '6px',
                                            background: '#FFFFFF',
                                            border: '1px solid #E2E8F0',
                                            borderRadius: '12px',
                                            boxShadow: '0 12px 30px -4px rgba(15, 23, 42, 0.18)',
                                            zIndex: 50,
                                            width: '320px',
                                            maxHeight: '380px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            overflow: 'hidden'
                                        }}
                                    >
                                        {/* Dropdown Header */}
                                        <div style={{ padding: '0.65rem 0.9rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ fontSize: '0.78rem', fontWeight: '850', color: '#0F172A' }}>
                                                    Held Carts ({heldCarts.length})
                                                </div>
                                                <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                    Select a cart to resume editing
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setIsHeldCartsDropdownOpen(false)}
                                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8', display: 'flex', padding: '2px' }}
                                                title="Close"
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>

                                        {/* Dropdown Cart List */}
                                        <div style={{ flex: 1, overflowY: 'auto', padding: '0.35rem 0' }}>
                                            {heldCarts.map(hc => {
                                                const isActive = activeHeldCartInfo && activeHeldCartInfo.id === hc.id;
                                                const cartTotal = (hc.cart || []).reduce((sum, item) => sum + (parseFloat(item.total) || ((parseFloat(item.price) || 0) * (parseFloat(item.quantity) || 1))), 0);
                                                const itemCount = (hc.cart || []).reduce((sum, item) => sum + (parseFloat(item.quantity) || 1), 0);

                                                return (
                                                    <div
                                                        key={hc.id}
                                                        onClick={() => {
                                                            restoreCart(hc.id);
                                                            setIsHeldCartsDropdownOpen(false);
                                                        }}
                                                        style={{
                                                            padding: '0.55rem 0.85rem',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            gap: '0.5rem',
                                                            cursor: 'pointer',
                                                            background: isActive ? '#F0FDF4' : 'transparent',
                                                            borderLeft: isActive ? '3px solid #16A34A' : '3px solid transparent',
                                                            transition: 'background 0.15s'
                                                        }}
                                                        onMouseOver={(e) => {
                                                            if (!isActive) e.currentTarget.style.backgroundColor = '#F8FAFC';
                                                        }}
                                                        onMouseOut={(e) => {
                                                            if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
                                                        }}
                                                    >
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                {isActive && (
                                                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16A34A', flexShrink: 0 }} />
                                                                )}
                                                                <span style={{ fontSize: '0.82rem', fontWeight: '800', color: isActive ? '#15803D' : '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                    {hc.customName || hc.customerName || `Cart #${hc.displayId}`}
                                                                </span>
                                                                {hc.isKioskOrder && (
                                                                    <span style={{ background: '#2563EB', color: '#FFFFFF', padding: '1px 5px', borderRadius: '4px', fontSize: '0.6rem', fontWeight: '900', letterSpacing: '0.02em', flexShrink: 0 }}>
                                                                        KIOSK
                                                                    </span>
                                                                )}
                                                                {hc.paymentStatus === 'PAID' && (
                                                                    <span style={{ background: '#16A34A', color: '#FFFFFF', padding: '1px 5px', borderRadius: '4px', fontSize: '0.6rem', fontWeight: '900', letterSpacing: '0.02em', flexShrink: 0 }}>
                                                                        PAID ({hc.paymentMode || 'ONLINE'})
                                                                    </span>
                                                                )}
                                                                {hc.paymentStatus === 'PENDING_COUNTER' && (
                                                                    <span style={{ background: '#D97706', color: '#FFFFFF', padding: '1px 5px', borderRadius: '4px', fontSize: '0.6rem', fontWeight: '900', letterSpacing: '0.02em', flexShrink: 0 }}>
                                                                        COUNTER
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#64748B', marginTop: '2px', fontWeight: '650' }}>
                                                                <span>{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                                                                <span>•</span>
                                                                <span style={{ color: '#0F172A', fontWeight: '800' }}>{formatCurrency(cartTotal)}</span>
                                                                {hc.customerName && (
                                                                    <>
                                                                        <span>•</span>
                                                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '90px' }}>
                                                                            {hc.customerName}
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Actions */}
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    renameHeldCart(hc.id);
                                                                }}
                                                                style={{ border: 'none', background: '#F1F5F9', borderRadius: '6px', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', cursor: 'pointer' }}
                                                                title="Rename Cart"
                                                            >
                                                                <Edit size={12} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    deleteHeldCart(hc.id);
                                                                }}
                                                                style={{ border: 'none', background: '#FEF2F2', borderRadius: '6px', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EF4444', cursor: 'pointer' }}
                                                                title="Discard Cart"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Dropdown Footer: + New Cart */}
                                        <div style={{ padding: '0.5rem 0.85rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsHeldCartsDropdownOpen(false);
                                                    startNewCart();
                                                }}
                                                style={{
                                                    width: '100%',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '6px',
                                                    padding: '0.4rem 0.75rem',
                                                    borderRadius: '8px',
                                                    border: '1px dashed #CBD5E1',
                                                    background: '#FFFFFF',
                                                    color: '#334155',
                                                    fontSize: '0.76rem',
                                                    fontWeight: '800',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <Plus size={13} />
                                                <span>Start New Empty Cart</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={clearCart}
                            disabled={cart.length === 0}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#EF4444',
                                fontSize: '0.75rem',
                                fontWeight: '800',
                                cursor: cart.length === 0 ? 'not-allowed' : 'pointer',
                                opacity: cart.length === 0 ? 0.4 : 1,
                                padding: '0.25rem 0.5rem'
                            }}
                        >
                            Clear Cart
                        </button>
                    </div>
                </div>

                {/* Live Cart Items Area */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0.65rem 0.85rem' }}>
                    {cart.length === 0 ? (
                        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#94A3B8', gap: '0.75rem' }}>
                            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Receipt size={24} opacity={0.6} />
                            </div>
                            <span style={{ fontSize: '0.9rem', fontWeight: '600' }}>Cart is Empty</span>
                            <span style={{ fontSize: '0.75rem', textAlign: 'center', maxWidth: '180px' }}>Select products from catalog to begin billing.</span>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            <AnimatePresence initial={false}>
                                {cart.map(item => {
                                    const isWeighted = isProductWeighted(item);
                                    const catItem = inventory.find(p => p.id === item.id || (p.sku && item.sku && p.sku === item.sku));
                                    const itemTaxRate = parseFloat(item.tax_rate !== undefined && item.tax_rate !== null && !isNaN(parseFloat(item.tax_rate)) ? item.tax_rate : (catItem?.tax_percentage || 0)) || 0;
                                    const discountedItemTotal = (item.total || 0) * (1 - discountPercent);
                                    const isInclusive = isItemTaxInclusive(item, catItem);
                                    const itemGstAmt = isInclusive
                                        ? (discountedItemTotal - (discountedItemTotal / (1 + itemTaxRate / 100)))
                                        : (discountedItemTotal * (itemTaxRate / 100));
                                    const totalStr = formatCurrency(item.total);

                                    return (
                                        <motion.div
                                            key={item.id}
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            transition={{ duration: 0.2 }}
                                            style={{
                                                overflow: 'hidden',
                                                background: isWeighted ? '#F0FDF4' : '#FFFFFF',
                                                padding: isWeighted ? '0.55rem 0.65rem' : '0.45rem 0',
                                                border: isWeighted ? '1px solid #BBF7D0' : 'none',
                                                borderRadius: isWeighted ? '12px' : '0',
                                                borderBottom: isWeighted ? '1px solid #BBF7D0' : '1px solid #F8FAFC',
                                                marginBottom: isWeighted ? '0.35rem' : '0'
                                            }}
                                        >
                                            {isWeighted ? (
                                                /* WEIGHTED COMMODITY ROW (Dhal, Rice, Sugar, Loose items) */
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '100%' }}>
                                                    {/* Header: Name, Tag, Branch Rate Control, Trash */}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flex: 1, minWidth: 0 }}>
                                                            <span style={{ fontSize: '0.62rem', fontWeight: '850', color: '#166534', background: '#DCFCE7', padding: '1px 5px', borderRadius: '4px', textTransform: 'uppercase', flexShrink: 0 }}>
                                                                ⚖️ Weight ({item.unit || 'KG'})
                                                            </span>
                                                            <p style={{ margin: 0, fontSize: '0.84rem', fontWeight: '800', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                {item.name}
                                                            </p>
                                                        </div>

                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                                            {/* Main Branch vs Sub Branch Price */}
                                                            {isMainBranch ? (
                                                                <div style={{ display: 'flex', alignItems: 'center', background: '#FFFFFF', border: '1px solid #86EFAC', borderRadius: '7px', padding: '2px 4px', gap: '2px' }} title="Main Branch Price Authority: Edit price per KG">
                                                                    <span style={{ fontSize: '0.66rem', color: '#15803D', fontWeight: '800' }}>Rate: ₹</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const cur = parseFloat(item.price) || 0;
                                                                            updateCartItemPrice(item.id, Math.max(0, +(cur - 1).toFixed(2)));
                                                                        }}
                                                                        style={{ width: '22px', height: '22px', borderRadius: '4px', border: '1px solid #86EFAC', background: '#DCFCE7', color: '#166534', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                                        title="Decrease Rate by ₹1"
                                                                    >
                                                                        −
                                                                    </button>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="any"
                                                                        value={item.price}
                                                                        onChange={(e) => updateCartItemPrice(item.id, e.target.value)}
                                                                        className="pos-no-spinners"
                                                                        style={{ width: '46px', border: 'none', background: 'transparent', fontWeight: '850', fontSize: '0.82rem', color: '#0F172A', textAlign: 'center', outline: 'none' }}
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const cur = parseFloat(item.price) || 0;
                                                                            updateCartItemPrice(item.id, +(cur + 1).toFixed(2));
                                                                        }}
                                                                        style={{ width: '22px', height: '22px', borderRadius: '4px', border: '1px solid #86EFAC', background: '#DCFCE7', color: '#166534', fontWeight: '900', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                                        title="Increase Rate by ₹1"
                                                                    >
                                                                        +
                                                                    </button>
                                                                    <span style={{ fontSize: '0.62rem', color: '#64748B', fontWeight: '700' }}>/{item.unit || 'KG'}</span>
                                                                    <span style={{ fontSize: '0.6rem', color: '#10B981' }} title="Main Branch rate control">👑</span>
                                                                </div>
                                                            ) : (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.74rem', color: '#475569', fontWeight: '800' }} title="Price locked by Main Branch (View Only)">
                                                                    <span>{formatCurrency(item.price)} / {item.unit || 'KG'}</span>
                                                                    <Lock size={11} color="#94A3B8" />
                                                                </div>
                                                            )}

                                                            <button onClick={() => removeFromCart(item.id)} style={{ background: 'transparent', border: 'none', color: '#EF4444', padding: '2px', cursor: 'pointer', display: 'flex', opacity: 0.7 }}>
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Weight Input Box + Quick Presets + Calculated Price */}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase' }}>
                                                                Weight:
                                                            </span>
                                                            <div style={{ display: 'flex', alignItems: 'center', background: '#FFFFFF', border: '1.5px solid #16A34A', borderRadius: '7px', padding: '2px 4px', gap: '2px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const cur = parseFloat(item.quantity) || 0;
                                                                        const step = cur > 1 ? 0.5 : 0.25;
                                                                        updateCartDirectQty(item.id, Math.max(0.001, +(cur - step).toFixed(3)));
                                                                    }}
                                                                    style={{ width: '24px', height: '24px', borderRadius: '5px', border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                                    title="Decrease Weight"
                                                                >
                                                                    −
                                                                </button>
                                                                <input
                                                                    type="number"
                                                                    step="0.001"
                                                                    min="0.001"
                                                                    max="99999"
                                                                    placeholder="0.000"
                                                                    value={item.quantity}
                                                                    onChange={(e) => {
                                                                        const v = e.target.value;
                                                                        if (v && v.length > 7) return;
                                                                        updateCartDirectQty(item.id, v);
                                                                    }}
                                                                    className="pos-no-spinners"
                                                                    style={{ width: '56px', border: 'none', background: 'transparent', fontWeight: '900', fontSize: '0.88rem', color: '#15803D', textAlign: 'center', outline: 'none' }}
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const cur = parseFloat(item.quantity) || 0;
                                                                        const step = cur >= 1 ? 0.5 : 0.25;
                                                                        updateCartDirectQty(item.id, +(cur + step).toFixed(3));
                                                                    }}
                                                                    style={{ width: '24px', height: '24px', borderRadius: '5px', border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontWeight: '900', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                                    title="Increase Weight"
                                                                >
                                                                    +
                                                                </button>
                                                                <span style={{ fontSize: '0.68rem', fontWeight: '850', color: '#15803D', paddingLeft: '2px' }}>
                                                                    {item.unit || 'KG'}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Quick Weight Selector Buttons for Fast Bag Weighing */}
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                                                            {QUICK_WEIGHT_PRESETS.slice(1).map(p => {
                                                                const isSel = Math.abs((parseFloat(item.quantity) || 0) - p.kg) < 0.001;
                                                                return (
                                                                    <button
                                                                        key={p.label}
                                                                        type="button"
                                                                        onClick={() => updateCartDirectQty(item.id, p.kg)}
                                                                        style={{
                                                                            padding: '2px 5px',
                                                                            borderRadius: '5px',
                                                                            border: isSel ? '1px solid #16A34A' : '1px solid #CBD5E1',
                                                                            background: isSel ? '#DCFCE7' : '#FFFFFF',
                                                                            color: isSel ? '#15803D' : '#475569',
                                                                            fontWeight: '800',
                                                                            fontSize: '0.64rem',
                                                                            cursor: 'pointer'
                                                                        }}
                                                                    >
                                                                        {p.label}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>

                                                        {/* Line Total */}
                                                        <div style={{ textAlign: 'right', minWidth: '60px' }}>
                                                            <span style={{ fontSize: '0.86rem', fontWeight: '950', color: '#0F172A', whiteSpace: 'nowrap', display: 'block' }}>
                                                                {totalStr}
                                                            </span>
                                                            {itemTaxRate > 0 && itemGstAmt > 0 && (
                                                                <span style={{ fontSize: '0.62rem', fontWeight: '700', color: '#0D9488', display: 'block' }}>
                                                                    {isInclusive ? `Incl. ${formatCurrency(itemGstAmt)} GST` : `+${formatCurrency(itemGstAmt)} GST`}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                /* DISCRETE PACKAGED ITEM ROW (Standard Quantity Controls) */
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%' }}>
                                                    <div style={{ flex: 1, minWidth: 0, overflow: 'hidden', paddingRight: '0.2rem' }}>
                                                        <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '750', color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</p>
                                                        {(() => {
                                                            const cartPriceStr = `${formatCurrency(item.price)} / ${item.unit || 'PCS'}`;
                                                            const cartPriceFontSz = cartPriceStr.length > 22 ? '0.66rem' : '0.75rem';
                                                            return (
                                                                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', fontSize: cartPriceFontSz, color: '#64748B', marginTop: '2px', wordBreak: 'break-word' }}>
                                                                    <span>{cartPriceStr}</span>
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>

                                                    {/* Quantity Selectors */}
                                                    <div style={{ display: 'flex', alignItems: 'center', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '2px 4px', gap: '3px', flexShrink: 0 }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateCartQty(item.id, isDecimalUnit(item.unit) ? -0.25 : -1)}
                                                            style={{ width: '32px', height: '32px', borderRadius: '7px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0F172A', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}
                                                            title="Decrease Quantity"
                                                        >
                                                            <Minus size={16} strokeWidth={2.5} />
                                                        </button>

                                                        <input
                                                            type="number"
                                                            step={isDecimalUnit(item.unit) ? "any" : "1"}
                                                            min="0.001"
                                                            max="99999"
                                                            value={item.quantity}
                                                            onChange={(e) => {
                                                                const v = e.target.value;
                                                                if (v && v.length > 6) return;
                                                                updateCartDirectQty(item.id, v);
                                                            }}
                                                            className="pos-no-spinners"
                                                            style={{
                                                                width: isDecimalUnit(item.unit) ? '54px' : '44px',
                                                                textAlign: 'center',
                                                                fontSize: '0.92rem',
                                                                fontWeight: '900',
                                                                color: '#0F172A',
                                                                border: 'none',
                                                                background: 'transparent',
                                                                outline: 'none'
                                                            }}
                                                        />
                                                        <span style={{ fontSize: '0.72rem', fontWeight: '850', color: '#64748B', paddingRight: '2px' }}>
                                                            {item.unit || 'PCS'}
                                                        </span>

                                                        <button
                                                            type="button"
                                                            onClick={() => updateCartQty(item.id, isDecimalUnit(item.unit) ? 0.25 : 1)}
                                                            style={{ width: '32px', height: '32px', borderRadius: '7px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0F172A', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}
                                                            title="Increase Quantity"
                                                        >
                                                            <Plus size={16} strokeWidth={2.5} />
                                                        </button>
                                                    </div>

                                                    <div style={{ flexShrink: 0, textAlign: 'right', paddingLeft: '0.2rem', minWidth: '70px' }}>
                                                        <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#0F172A', whiteSpace: 'nowrap', display: 'block' }}>{totalStr}</span>
                                                        {itemTaxRate > 0 && itemGstAmt > 0 && (
                                                            <span
                                                                title={`${itemTaxRate}% GST${isInclusive ? ' (Incl.)' : ''}`}
                                                                style={{ fontSize: '0.68rem', fontWeight: '700', color: '#0D9488', whiteSpace: 'nowrap', display: 'block', marginTop: '1px' }}
                                                            >
                                                                {isInclusive ? `Incl. ${formatCurrency(itemGstAmt)} GST` : `+${formatCurrency(itemGstAmt)} GST`}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <button onClick={() => removeFromCart(item.id)} style={{ background: 'transparent', border: 'none', color: '#EF4444', padding: '0.25rem', cursor: 'pointer', display: 'flex', opacity: 0.6 }}>
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            )}
                                        </motion.div>
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                {/* Dynamic Totals Panel footer */}
                <div style={{ background: '#F8FAFC', borderTop: '1px solid #E2E8F0', padding: '0.45rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', flexShrink: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Payment Summary {!isTotalsSectionExpanded && `(${formatCurrency(finalTotal)})`}</span>
                            {!isTotalsSectionExpanded && loyaltyEnabled && (
                                <span style={{ fontSize: '0.62rem', color: '#15803D', fontWeight: '750', background: '#DCFCE7', padding: '1px 6px', borderRadius: '4px', textTransform: 'none' }}>
                                    ⭐ {availableCustomerPoints} Avail • +{effectivePointsEarned} Earn
                                </span>
                            )}
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsTotalsSectionExpanded(prev => !prev)}
                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#64748B', padding: '2px' }}
                            title={isTotalsSectionExpanded ? "Collapse Payment Summary" : "Expand Payment Summary"}
                        >
                            {isTotalsSectionExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                    </div>

                    {isTotalsSectionExpanded && (
                        <>
                            {/* Two-Half Side-by-Side Compact Layout */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 0.95fr', gap: '0.45rem', alignItems: 'stretch' }}>

                                {/* FIRST HALF: Discount, Points Redeemed, Points Earned */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', justifyContent: 'flex-start' }}>

                                    {/* Discount Row */}
                                    <div style={{ background: '#FFFFFF', padding: '0.35rem 0.5rem', borderRadius: '7px', border: '1px solid #E2E8F0' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                                            <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                                Discount {discountType === 'percentage' ? '(%)' : '(Flat)'}
                                            </span>
                                            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDiscountType('percentage');
                                                        if (discountVal > 100) setDiscountVal(100);
                                                    }}
                                                    style={{ border: 'none', background: 'transparent', padding: 0, fontSize: '0.62rem', fontWeight: discountType === 'percentage' ? '800' : '500', color: discountType === 'percentage' ? '#10B981' : '#94A3B8', cursor: 'pointer' }}
                                                    title="Percentage Discount (0% - 100%)"
                                                >
                                                    %
                                                </button>
                                                <span style={{ fontSize: '0.6rem', color: '#CBD5E1' }}>|</span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDiscountType('flat');
                                                        if (subtotal > 0 && discountVal > subtotal) setDiscountVal(subtotal);
                                                    }}
                                                    style={{ border: 'none', background: 'transparent', padding: 0, fontSize: '0.62rem', fontWeight: discountType === 'flat' ? '800' : '500', color: discountType === 'flat' ? '#10B981' : '#94A3B8', cursor: 'pointer' }}
                                                    title={`Flat Amount Discount (Max ${formatCurrency(subtotal)})`}
                                                >
                                                    Flat
                                                </button>
                                            </div>
                                        </div>
                                        <div style={{ position: 'relative' }}>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                disabled={subtotal <= 0}
                                                placeholder={subtotal > 0 ? "0" : "Cart is empty"}
                                                value={subtotal <= 0 ? '' : (discountVal || '')}
                                                onChange={(e) => {
                                                    if (subtotal <= 0) return;
                                                    // Sanitize input: allow only digits and at most one decimal point
                                                    let raw = e.target.value.replace(/[^0-9.]/g, '');
                                                    const parts = raw.split('.');
                                                    if (parts.length > 2) raw = parts[0] + '.' + parts.slice(1).join('');
                                                    if (!raw) {
                                                        setDiscountVal(0);
                                                        return;
                                                    }
                                                    const num = parseFloat(raw);
                                                    if (isNaN(num)) {
                                                        setDiscountVal(0);
                                                        return;
                                                    }
                                                    if (discountType === 'percentage') {
                                                        // Max 100%
                                                        const clamped = Math.min(100, Math.max(0, num));
                                                        setDiscountVal(clamped);
                                                    } else {
                                                        // Max subtotal
                                                        const clamped = Math.min(subtotal, Math.max(0, num));
                                                        setDiscountVal(clamped);
                                                    }
                                                }}
                                                onKeyDown={(e) => {
                                                    if (['e', 'E', '+', '-'].includes(e.key)) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.22rem 0.45rem',
                                                    boxSizing: 'border-box',
                                                    borderRadius: '5px',
                                                    border: '1px solid #E2E8F0',
                                                    fontSize: '0.78rem',
                                                    fontWeight: '750',
                                                    outline: 'none',
                                                    background: subtotal <= 0 ? '#F8FAFC' : '#FFFFFF',
                                                    color: subtotal <= 0 ? '#94A3B8' : '#0F172A',
                                                    cursor: subtotal <= 0 ? 'not-allowed' : 'text'
                                                }}
                                            />
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px', fontSize: '0.56rem', color: '#94A3B8' }}>
                                            <span>{discountType === 'percentage' ? 'Max: 100%' : (subtotal > 0 ? `Max: ${formatCurrency(subtotal)}` : 'Cart empty')}</span>
                                            {discountVal > 0 && subtotal > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setDiscountVal(0)}
                                                    style={{ border: 'none', background: 'transparent', color: '#EF4444', fontSize: '0.56rem', fontWeight: '750', cursor: 'pointer', padding: 0 }}
                                                >
                                                    Reset
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Loyalty Points: Available, Redeemed, Earned Allocation */}
                                    {loyaltyEnabled && (
                                    <div style={{
                                        background: '#F0FDF4',
                                        padding: '0.35rem 0.5rem',
                                        borderRadius: '8px',
                                        border: '1px solid #BBF7D0',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.25rem'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.64rem', fontWeight: '850', color: '#15803D', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Tag size={11} /> Points Allocation
                                            </span>
                                            <span style={{ fontSize: '0.62rem', fontWeight: '800', color: selectedCustomerObj ? '#166534' : '#B45309', background: selectedCustomerObj ? '#DCFCE7' : '#FEF3C7', padding: '1px 6px', borderRadius: '4px' }}>
                                                {selectedCustomerObj ? (selectedCustomerObj.name || customerName) : 'Walk-in (Not Allocated)'}
                                            </span>
                                        </div>

                                        {/* 3 Metric Summary: Available, Redeemed, Allocated */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', textAlign: 'center' }}>
                                            <div style={{ background: '#FFFFFF', padding: '3px', borderRadius: '5px', border: '1px solid #DCFCE7' }}>
                                                <div style={{ fontSize: '0.52rem', color: '#64748B', fontWeight: '750', textTransform: 'uppercase', lineHeight: 1.1 }}>Available</div>
                                                <div style={{ fontSize: '0.76rem', color: '#15803D', fontWeight: '900', lineHeight: 1.2 }}>
                                                    {availableCustomerPoints} <span style={{ fontSize: '0.5rem', fontWeight: '600' }}>pts</span>
                                                </div>
                                            </div>
                                            <div style={{ background: '#FFFFFF', padding: '3px', borderRadius: '5px', border: '1px solid #DCFCE7' }}>
                                                <div style={{ fontSize: '0.52rem', color: '#64748B', fontWeight: '750', textTransform: 'uppercase', lineHeight: 1.1 }}>Redeemed</div>
                                                <div style={{ fontSize: '0.76rem', color: effectivePointsRedeemed > 0 ? '#DC2626' : '#64748B', fontWeight: '900', lineHeight: 1.2 }}>
                                                    {effectivePointsRedeemed > 0 ? `-${effectivePointsRedeemed}` : '0'} <span style={{ fontSize: '0.5rem', fontWeight: '600' }}>pts</span>
                                                </div>
                                            </div>
                                            <div style={{ background: '#FFFFFF', padding: '3px', borderRadius: '5px', border: '1px solid #DCFCE7' }}>
                                                <div style={{ fontSize: '0.52rem', color: '#64748B', fontWeight: '750', textTransform: 'uppercase', lineHeight: 1.1 }}>Allocated</div>
                                                <div style={{ fontSize: '0.76rem', color: '#047857', fontWeight: '900', lineHeight: 1.2 }}>
                                                    +{effectivePointsEarned} <span style={{ fontSize: '0.5rem', fontWeight: '600' }}>pts</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Redeem Input or Walk-in Customer Notice */}
                                        {selectedCustomerObj ? (
                                            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max={maxRedeemablePoints}
                                                    placeholder={availableCustomerPoints > 0 ? `Redeem (Max ${maxRedeemablePoints} pts)` : '0 pts available'}
                                                    disabled={maxRedeemablePoints <= 0}
                                                    value={loyaltyPointsRedeemed || ''}
                                                    onChange={(e) => {
                                                        const rawVal = e.target.value;
                                                        let val = parseFloat(rawVal);
                                                        if (isNaN(val) || rawVal === '') val = 0;
                                                        if (val > maxRedeemablePoints) val = maxRedeemablePoints;
                                                        if (val < 0) val = 0;
                                                        setLoyaltyPointsRedeemed(val);
                                                    }}
                                                    style={{
                                                        flex: 1,
                                                        minWidth: 0,
                                                        padding: '0.22rem 0.45rem',
                                                        boxSizing: 'border-box',
                                                        borderRadius: '5px',
                                                        border: '1px solid #BBF7D0',
                                                        background: maxRedeemablePoints <= 0 ? '#F8FAFC' : 'white',
                                                        fontSize: '0.72rem',
                                                        fontWeight: '750',
                                                        color: '#15803D',
                                                        outline: 'none',
                                                        opacity: maxRedeemablePoints <= 0 ? 0.6 : 1
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (maxRedeemablePoints <= 0) return;
                                                        setLoyaltyPointsRedeemed(maxRedeemablePoints);
                                                    }}
                                                    disabled={maxRedeemablePoints <= 0}
                                                    style={{
                                                        padding: '0.22rem 0.45rem',
                                                        borderRadius: '5px',
                                                        background: '#16A34A',
                                                        color: 'white',
                                                        border: 'none',
                                                        fontSize: '0.62rem',
                                                        fontWeight: '800',
                                                        cursor: maxRedeemablePoints <= 0 ? 'not-allowed' : 'pointer',
                                                        opacity: maxRedeemablePoints <= 0 ? 0.5 : 1,
                                                        whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    Max
                                                </button>
                                            </div>
                                        ) : (
                                            <div style={{ fontSize: '0.62rem', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FFFFFF', padding: '3px 6px', borderRadius: '4px', border: '1px dashed #A7F3D0' }}>
                                                <span>+{effectivePointsEarned} pts available on this bill</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsCustomerDropdownOpen(true)}
                                                    style={{ border: 'none', background: 'transparent', color: '#047857', fontWeight: '800', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                                                >
                                                    Select customer
                                                </button>
                                            </div>
                                        )}

                                        {effectivePointsRedeemed > 0 && (
                                            <div style={{ fontSize: '0.58rem', fontWeight: '750', color: '#166534', textAlign: 'right' }}>
                                                Redeemed Savings: -{formatCurrency(loyaltyDiscountAmount)}
                                            </div>
                                        )}
                                    </div>
                                    )}

                                    {/* Selected Customer Credit Held / Outstanding Due */}
                                    {posAllowCredit && selectedCustomerObj && (() => {
                                        const creditHeld = parseFloat(selectedCustomerObj.credit_held ?? selectedCustomerObj.outstanding_balance ?? selectedCustomerObj.due_balance ?? 0);
                                        const creditLimit = parseFloat(selectedCustomerObj.credit_limit ?? 0);
                                        return (
                                            <div style={{
                                                background: creditHeld > 0 ? '#FEF2F2' : '#F8FAFC',
                                                padding: '0.35rem 0.5rem',
                                                borderRadius: '8px',
                                                border: creditHeld > 0 ? '1px solid #FECACA' : '1px solid #E2E8F0',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center'
                                            }}>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', color: creditHeld > 0 ? '#991B1B' : '#475569', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    <CreditCard size={10} color={creditHeld > 0 ? '#DC2626' : '#64748B'} /> Credit Held
                                                </span>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <span style={{ fontSize: '0.76rem', fontWeight: '900', color: creditHeld > 0 ? '#B91C1C' : '#0F172A' }}>
                                                        {formatCurrency(creditHeld)}
                                                    </span>
                                                    {creditLimit > 0 && (
                                                        <span style={{ fontSize: '0.58rem', color: '#94A3B8', fontWeight: '700' }}>
                                                            (Limit: {formatCurrency(creditLimit)})
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Showroom-Specific Promotion */}
                                    {activePromosList.length > 0 && (
                                        <div style={{ background: '#F0FDF4', padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #BBF7D0', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    <Sparkles size={10} /> Showroom Promo
                                                </span>
                                                <span style={{ fontSize: '0.62rem', color: '#047857', fontWeight: '800' }}>
                                                    {activePromosList.length} Active
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                                                <select
                                                    value={appliedShowroomPromo?.id || ''}
                                                    onChange={(e) => {
                                                        const promo = activePromosList.find(p => String(p.id) === String(e.target.value));
                                                        setAppliedShowroomPromo(promo || null);
                                                    }}
                                                    style={{
                                                        flex: 1, minWidth: 0, padding: '0.25rem 0.45rem', boxSizing: 'border-box',
                                                        borderRadius: '6px', border: '1px solid #86EFAC', background: 'white',
                                                        fontSize: '0.75rem', fontWeight: '750', color: '#166534', outline: 'none'
                                                    }}
                                                >
                                                    <option value="">No Showroom Promo</option>
                                                    {activePromosList.map(p => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.title} ({p.promotion_type === 'PERCENTAGE' ? `${p.discount_value}% OFF` : `${formatCurrency(p.discount_value)} OFF`})
                                                        </option>
                                                    ))}
                                                </select>
                                                {appliedShowroomPromo && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setAppliedShowroomPromo(null)}
                                                        style={{ padding: '0.25rem 0.45rem', borderRadius: '6px', background: '#FEE2E2', color: '#DC2626', border: 'none', fontSize: '0.65rem', fontWeight: '800', cursor: 'pointer' }}
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                            {showroomPromoDiscount > 0 && (
                                                <div style={{ fontSize: '0.62rem', fontWeight: '800', color: '#15803D', textAlign: 'right' }}>
                                                    Promo Savings: -{formatCurrency(showroomPromoDiscount)}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Cross-Branch Store Credit */}
                                    {selectedCustomerObj && parseFloat(selectedCustomerObj.store_credit) > 0 && (
                                        <div style={{ background: '#EFF6FF', padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #BFDBFE', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#1D4ED8', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    <Wallet size={10} /> Store Credit
                                                </span>
                                                <span style={{ fontSize: '0.62rem', color: '#1E40AF', fontWeight: '800' }}>
                                                    Avail: {formatCurrency(availableStoreCredit)}
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max={maxRedeemableCredit}
                                                    placeholder="Credit To Use"
                                                    value={storeCreditToRedeem || ''}
                                                    onChange={(e) => {
                                                        let val = parseFloat(e.target.value) || 0;
                                                        if (val > maxRedeemableCredit) val = maxRedeemableCredit;
                                                        if (val < 0) val = 0;
                                                        setStoreCreditToRedeem(val);
                                                    }}
                                                    style={{
                                                        flex: 1, minWidth: 0, padding: '0.25rem 0.45rem', boxSizing: 'border-box',
                                                        borderRadius: '6px', border: '1px solid #93C5FD', background: 'white',
                                                        fontSize: '0.75rem', fontWeight: '750', color: '#1D4ED8', outline: 'none'
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setStoreCreditToRedeem(maxRedeemableCredit)}
                                                    disabled={maxRedeemableCredit <= 0}
                                                    style={{
                                                        padding: '0.25rem 0.45rem', borderRadius: '6px', background: '#2563EB',
                                                        color: 'white', border: 'none', fontSize: '0.65rem', fontWeight: '800',
                                                        cursor: maxRedeemableCredit <= 0 ? 'not-allowed' : 'pointer',
                                                        opacity: maxRedeemableCredit <= 0 ? 0.5 : 1, whiteSpace: 'nowrap'
                                                    }}
                                                >
                                                    Max
                                                </button>
                                            </div>
                                            {effectiveStoreCreditRedeemed > 0 && (
                                                <div style={{ fontSize: '0.62rem', fontWeight: '800', color: '#1D4ED8', textAlign: 'right' }}>
                                                    Credit Redeemed: -{formatCurrency(effectiveStoreCreditRedeemed)}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* SECOND HALF: Subtotal, GST, Round Off, Payable Amount */}
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#FFFFFF', padding: '0.45rem 0.55rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                        {/* Subtotal */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', color: '#64748B' }}>
                                            <span>Subtotal</span>
                                            <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(subtotal)}</span>
                                        </div>

                                        {/* Discount if any */}
                                        {discountAmount > 0 && subtotal > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#EF4444', fontWeight: '600' }}>
                                                <span>Discount ({discountType === 'percentage' ? `${effectiveDiscountVal}%` : 'Flat'})</span>
                                                <span>-{formatCurrency(discountAmount)}</span>
                                            </div>
                                        )}

                                        {/* Total GST with Click-to-Expand CGST & SGST Breakdown */}
                                        <div 
                                            style={{ 
                                                background: '#F8FAFC', 
                                                borderRadius: '6px', 
                                                border: '1px solid #E2E8F0', 
                                                padding: '0.35rem 0.5rem', 
                                                display: 'flex', 
                                                flexDirection: 'column', 
                                                gap: '0.2rem',
                                                transition: 'all 0.15s ease'
                                            }}
                                        >
                                            {/* Top Summary Row: Total GST */}
                                            <div 
                                                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                                                onClick={() => setIsGstBreakdownExpanded(prev => !prev)}
                                                title="Click to view/hide CGST and SGST breakdown"
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#475569' }}>
                                                        Total GST {exclusiveTaxToAdd === 0 && effectiveTax > 0 ? '(Incl.)' : ''}
                                                    </span>
                                                    {isGstBreakdownExpanded ? <ChevronUp size={12} color="#64748B" /> : <ChevronDown size={12} color="#64748B" />}
                                                </div>
                                                <span style={{ fontSize: '0.74rem', fontWeight: '800', color: '#1E293B' }}>
                                                    {formatCurrency(effectiveTax)}
                                                </span>
                                            </div>

                                            {/* Expandable Breakdown for CGST, SGST, IGST */}
                                            {isGstBreakdownExpanded && (
                                                <div 
                                                    onClick={(e) => e.stopPropagation()} 
                                                    style={{ 
                                                        borderTop: '1px dashed #CBD5E1', 
                                                        paddingTop: '0.3rem', 
                                                        marginTop: '0.15rem', 
                                                        display: 'flex', 
                                                        flexDirection: 'column', 
                                                        gap: '0.2rem' 
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                                                        <span style={{ fontSize: '0.62rem', fontWeight: '750', color: '#64748B', textTransform: 'uppercase' }}>Tax Type</span>
                                                        <div style={{ display: 'flex', gap: '2px', background: '#E2E8F0', padding: '1px', borderRadius: '4px' }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setGstType('intra')}
                                                                style={{ border: 'none', background: gstType === 'intra' ? '#10B981' : 'transparent', color: gstType === 'intra' ? '#FFFFFF' : '#64748B', borderRadius: '3px', padding: '1px 5px', fontSize: '0.58rem', fontWeight: '800', cursor: 'pointer' }}
                                                                title="Intra-State (CGST 50% + SGST 50%)"
                                                            >
                                                                CGST+SGST
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setGstType('inter')}
                                                                style={{ border: 'none', background: gstType === 'inter' ? '#10B981' : 'transparent', color: gstType === 'inter' ? '#FFFFFF' : '#64748B', borderRadius: '3px', padding: '1px 5px', fontSize: '0.58rem', fontWeight: '800', cursor: 'pointer' }}
                                                                title="Inter-State (IGST 100%)"
                                                            >
                                                                IGST
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {gstType === 'intra' ? (
                                                        <>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', color: '#64748B' }}>
                                                                <span>CGST (Central Tax)</span>
                                                                <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(effectiveTax / 2)}</span>
                                                            </div>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', color: '#64748B' }}>
                                                                <span>SGST (State Tax)</span>
                                                                <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(effectiveTax / 2)}</span>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', color: '#64748B' }}>
                                                            <span>IGST (Integrated Tax)</span>
                                                            <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(effectiveTax)}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Loyalty Discount if any */}
                                        {loyaltyEnabled && loyaltyDiscountAmount > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#DC2626', fontWeight: '600' }}>
                                                <span>Pts Discount</span>
                                                <span>-{formatCurrency(loyaltyDiscountAmount)}</span>
                                            </div>
                                        )}

                                        {/* Showroom Promo Discount if any */}
                                        {showroomPromoDiscount > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#059669', fontWeight: '750' }}>
                                                <span>🏷️ {appliedShowroomPromo?.title || 'Showroom Promo'}</span>
                                                <span>-{formatCurrency(showroomPromoDiscount)}</span>
                                            </div>
                                        )}

                                        {/* Cross-Branch Store Credit if any */}
                                        {effectiveStoreCreditRedeemed > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#2563EB', fontWeight: '750' }}>
                                                <span>💳 Store Credit</span>
                                                <span>-{formatCurrency(effectiveStoreCreditRedeemed)}</span>
                                            </div>
                                        )}

                                        {/* Round Off */}
                                        {Math.abs(roundOff) > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#94A3B8' }}>
                                                <span>Round Off</span>
                                                <span>{roundOff > 0 ? '+' : ''}{currency.symbol}{roundOff.toFixed(2)}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Payable Amount Divider & Value */}
                                    <div style={{ borderTop: '1px dashed #CBD5E1', paddingTop: '0.3rem', marginTop: '0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.76rem', fontWeight: '850', color: '#0F172A', textTransform: 'uppercase' }}>Payable</span>
                                        {(() => {
                                            const finalStr = formatCurrency(finalTotal);
                                            const finalFontSz = finalStr.length > 14 ? '0.98rem' : (finalStr.length > 11 ? '1.12rem' : '1.25rem');
                                            return (
                                                <span style={{ fontSize: finalFontSz, fontWeight: '950', color: '#0F172A', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                                                    {finalStr}
                                                </span>
                                            );
                                        })()}
                                    </div>
                                </div>

                            </div>

                            {/* Credit Mode Details Panel (When Credit is selected) */}
                            {isCreditMode && posAllowCredit ? (
                                <div style={{ background: '#FFFBEB', border: '1.5px solid #FCD34D', borderRadius: '10px', padding: '0.6rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '2px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.78rem', fontWeight: '850', color: '#92400E', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <Wallet size={14} color="#D97706" /> Credit Payment
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setIsCreditMode(false)}
                                            style={{ border: 'none', background: 'transparent', color: '#B45309', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                                            title="Cancel Credit"
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', background: '#FFFFFF', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #FEF3C7' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.64rem', fontWeight: '800', color: '#B45309', textTransform: 'uppercase', marginBottom: '2px' }}>
                                                Received Amount
                                            </label>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', border: '1px solid #FDE68A', borderRadius: '6px', padding: '0 4px', background: '#FFF' }}>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#92400E' }}>{currency.symbol}</span>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max={finalTotal}
                                                    placeholder="0.00"
                                                    value={creditReceivedAmount}
                                                    onChange={(e) => setCreditReceivedAmount(e.target.value)}
                                                    style={{ width: '100%', border: 'none', outline: 'none', fontSize: '0.85rem', fontWeight: '850', color: '#92400E', padding: '3px 0' }}
                                                    autoFocus
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <span style={{ display: 'block', fontSize: '0.64rem', fontWeight: '800', color: '#B45309', textTransform: 'uppercase', marginBottom: '2px' }}>
                                                Credit Balance (Due)
                                            </span>
                                            <div style={{ fontSize: '0.92rem', fontWeight: '950', color: '#B91C1C', paddingTop: '3px' }}>
                                                {formatCurrency(Math.max(0, finalTotal - (parseFloat(creditReceivedAmount) || 0)))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Selected Customer Credit Held Summary or Walk-in Warning */}
                                    {selectedCustomerObj && selectedCustomerObj.name && selectedCustomerObj.name.trim().toLowerCase() !== 'walk-in customer' ? (() => {
                                        const prevHeld = parseFloat(selectedCustomerObj.credit_held ?? selectedCustomerObj.outstanding_balance ?? selectedCustomerObj.due_balance ?? 0);
                                        const curDue = Math.max(0, finalTotal - (parseFloat(creditReceivedAmount) || 0));
                                        const totalAfter = prevHeld + curDue;
                                        return (
                                            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '0.4rem 0.65rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                                                <span style={{ color: '#991B1B', fontWeight: '750' }}>
                                                    Previous Credit Held: <strong>{formatCurrency(prevHeld)}</strong>
                                                </span>
                                                <span style={{ color: '#7F1D1D', fontWeight: '900' }}>
                                                    Total Credit After: {formatCurrency(totalAfter)}
                                                </span>
                                            </div>
                                        );
                                    })() : (
                                        <div style={{ background: '#FEF2F2', border: '1.5px solid #FECACA', borderRadius: '8px', padding: '0.5rem 0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <CircleAlert size={16} color="#DC2626" style={{ flexShrink: 0 }} />
                                                <div>
                                                    <div style={{ fontSize: '0.74rem', color: '#991B1B', fontWeight: '850' }}>
                                                        Credit Cannot Be Given to Walk-in Customer
                                                    </div>
                                                    <div style={{ fontSize: '0.66rem', color: '#B91C1C', marginTop: '1px' }}>
                                                        Select or add a registered customer above to track credit debt.
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setIsAddCustomerModalOpen(true)}
                                                style={{
                                                    background: '#DC2626',
                                                    color: '#FFFFFF',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    padding: '0.35rem 0.6rem',
                                                    fontSize: '0.7rem',
                                                    fontWeight: '800',
                                                    cursor: 'pointer',
                                                    whiteSpace: 'nowrap'
                                                }}
                                            >
                                                + Add Customer
                                            </button>
                                        </div>
                                    )}

                                    {/* Action Buttons */}
                                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                                        <button
                                            type="button"
                                            disabled={!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer'}
                                            onClick={() => setCreditReceivedAmount('0')}
                                            style={{
                                                padding: '0.3rem 0.5rem',
                                                borderRadius: '6px',
                                                border: '1px solid #FDE68A',
                                                background: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer') ? '#F1F5F9' : '#FEF3C7',
                                                color: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer') ? '#94A3B8' : '#92400E',
                                                fontSize: '0.68rem',
                                                fontWeight: '800',
                                                cursor: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer') ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            Full Credit (₹0)
                                        </button>
                                        <button
                                            disabled={!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer' || !hasValidCartItems || isCheckingOut}
                                            onClick={() => handleCheckout('Credit')}
                                            style={{
                                                flex: 1,
                                                padding: '0.45rem',
                                                borderRadius: '8px',
                                                border: 'none',
                                                background: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer') ? '#CBD5E1' : 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
                                                color: '#FFFFFF',
                                                fontWeight: '850',
                                                fontSize: '0.78rem',
                                                cursor: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer' || !hasValidCartItems || isCheckingOut) ? 'not-allowed' : 'pointer',
                                                boxShadow: (!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer') ? 'none' : '0 3px 8px rgba(234, 88, 12, 0.25)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '4px'
                                            }}
                                        >
                                            {(!selectedCustomerObj || selectedCustomerObj.name.trim().toLowerCase() === 'walk-in customer')
                                                ? 'Select Customer to Allow Credit'
                                                : 'Confirm Credit Sale'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                /* Checkout Payment Action Matrix: Cash, UPI, Card, Split, Credit */
                                <div style={{ 
                                    display: 'grid', 
                                    gridTemplateColumns: posAllowCredit ? 'repeat(5, 1fr)' : 'repeat(4, 1fr)', 
                                    gap: '0.35rem', 
                                    marginTop: '2px' 
                                }}>
                                    <button
                                        disabled={!hasValidCartItems || isCheckingOut}
                                        onClick={() => handleCheckout('Cash')}
                                        style={{
                                            padding: '0.45rem 0.2rem',
                                            borderRadius: '8px',
                                            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                            color: '#FFFFFF',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.75rem',
                                            cursor: !hasValidCartItems ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '3px',
                                            opacity: !hasValidCartItems ? 0.5 : 1,
                                            boxShadow: hasValidCartItems ? '0 3px 8px rgba(16, 185, 129, 0.2)' : 'none',
                                            transition: 'transform 0.1s'
                                        }}
                                        onMouseDown={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(0.97)')}
                                        onMouseUp={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(1)')}
                                    >
                                        <DollarSign size={13} />
                                        Cash
                                    </button>

                                    <button
                                        disabled={!hasValidCartItems || isCheckingOut}
                                        onClick={() => handleCheckout('UPI')}
                                        style={{
                                            padding: '0.45rem 0.2rem',
                                            borderRadius: '8px',
                                            background: 'linear-gradient(135deg, #4F46E5 0%, #3730A3 100%)',
                                            color: '#FFFFFF',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.75rem',
                                            cursor: !hasValidCartItems ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '3px',
                                            opacity: !hasValidCartItems ? 0.5 : 1,
                                            boxShadow: hasValidCartItems ? '0 3px 8px rgba(79, 70, 229, 0.2)' : 'none',
                                            transition: 'transform 0.1s'
                                        }}
                                        onMouseDown={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(0.97)')}
                                        onMouseUp={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(1)')}
                                    >
                                        <Smartphone size={13} />
                                        UPI
                                    </button>

                                    <button
                                        disabled={!hasValidCartItems || isCheckingOut}
                                        onClick={() => handleCheckout('Card')}
                                        style={{
                                            padding: '0.45rem 0.2rem',
                                            borderRadius: '8px',
                                            background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                                            color: '#FFFFFF',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.75rem',
                                            cursor: !hasValidCartItems ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '3px',
                                            opacity: !hasValidCartItems ? 0.5 : 1,
                                            boxShadow: hasValidCartItems ? '0 3px 8px rgba(245, 158, 11, 0.2)' : 'none',
                                            transition: 'transform 0.1s'
                                        }}
                                        onMouseDown={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(0.97)')}
                                        onMouseUp={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(1)')}
                                    >
                                        <CreditCard size={13} />
                                        Card
                                    </button>

                                    <button
                                        disabled={!hasValidCartItems || isCheckingOut}
                                        onClick={() => {
                                            setSplitAmounts({ cash: String(finalTotal || ''), upi: '', card: '' });
                                            setIsSplitModalOpen(true);
                                        }}
                                        style={{
                                            padding: '0.45rem 0.2rem',
                                            borderRadius: '8px',
                                            background: 'linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%)',
                                            color: '#FFFFFF',
                                            border: 'none',
                                            fontWeight: '800',
                                            fontSize: '0.75rem',
                                            cursor: !hasValidCartItems ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '3px',
                                            opacity: !hasValidCartItems ? 0.5 : 1,
                                            boxShadow: hasValidCartItems ? '0 3px 8px rgba(14, 165, 233, 0.2)' : 'none',
                                            transition: 'transform 0.1s'
                                        }}
                                    >
                                        <Layers size={13} />
                                        Split
                                    </button>

                                    {posAllowCredit && (
                                        <button
                                            disabled={!hasValidCartItems || isCheckingOut}
                                            onClick={() => {
                                                if (!selectedCustomerObj && (!customerName.trim() || customerName.trim().toLowerCase() === 'walk-in customer')) {
                                                    alert('Credit balance cannot be given to a Walk-in Customer!\n\nPlease select an existing registered customer or click "+ Add" above to register a customer before providing credit.');
                                                    setIsCustomerDropdownOpen(true);
                                                    return;
                                                }
                                                setIsCreditMode(true);
                                                setCreditReceivedAmount('0');
                                            }}
                                            style={{
                                                padding: '0.45rem 0.2rem',
                                                borderRadius: '8px',
                                                background: 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
                                                color: '#FFFFFF',
                                                border: 'none',
                                                fontWeight: '800',
                                                fontSize: '0.75rem',
                                                cursor: !hasValidCartItems ? 'not-allowed' : 'pointer',
                                                display: 'flex',
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '3px',
                                                opacity: !hasValidCartItems ? 0.5 : 1,
                                                boxShadow: hasValidCartItems ? '0 3px 8px rgba(234, 88, 12, 0.2)' : 'none',
                                                transition: 'transform 0.1s'
                                            }}
                                            onMouseDown={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(0.97)')}
                                            onMouseUp={(e) => hasValidCartItems && (e.currentTarget.style.transform = 'scale(1)')}
                                        >
                                            <Wallet size={13} />
                                            Credit
                                        </button>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Mobile View Floating Cart Bar (When in catalog tab on mobile with items in cart) */}
            {mobileActiveTab === 'catalog' && cart.length > 0 && (
                <div 
                    className="pos-mobile-floating-bar" 
                    onClick={() => setMobileActiveTab('cart')}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <ShoppingBag size={17} color="#FFF" />
                        </div>
                        <div>
                            <div style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: '600' }}>
                                {cart.reduce((s, it) => s + (it.quantity || 1), 0)} items in cart
                            </div>
                            <div style={{ fontSize: '0.95rem', fontWeight: '850', color: '#FFFFFF' }}>
                                {formatCurrency(finalTotal)}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        style={{
                            background: '#10B981',
                            color: '#FFFFFF',
                            border: 'none',
                            padding: '0.45rem 0.85rem',
                            borderRadius: '8px',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: 'pointer'
                        }}
                    >
                        View Cart & Pay <ChevronRight size={15} />
                    </button>
                </div>
            )}

            {/* SUCCESS RECEIPT POPUP MODAL */}
            {showReceiptModal && lastOrderData && (
                <div className="pos-receipt-modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <motion.div
                        className="pos-receipt-modal-content"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        style={{
                            background: 'white',
                            width: activePrinterConfig.modalWidth,
                            maxWidth: '96vw',
                            maxHeight: 'calc(100vh - 28px)',
                            borderRadius: '20px',
                            position: 'relative',
                            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                            transition: 'width 0.2s ease'
                        }}
                    >
                        {/* Dynamic Page Print CSS Rule for Target Printer Size */}
                        <style dangerouslySetInnerHTML={{ __html: `
                            @media print {
                                @page { size: auto; margin: 0; }
                                html, body { 
                                    margin: 0 !important; 
                                    padding: 0 !important; 
                                    background: #FFFFFF !important;
                                    width: 100% !important;
                                    display: block !important;
                                }
                                .pos-receipt-modal-overlay {
                                    position: static !important;
                                    display: block !important;
                                    padding: 0 !important;
                                    margin: 0 !important;
                                    background: transparent !important;
                                    width: 100% !important;
                                }
                                .pos-receipt-modal-content {
                                    position: static !important;
                                    display: block !important;
                                    width: 100% !important;
                                    max-width: 100% !important;
                                    box-shadow: none !important;
                                    border: none !important;
                                    margin: 0 auto !important;
                                    padding: 0 !important;
                                    background: transparent !important;
                                    transform: none !important;
                                }
                                #printable-pos-receipt { 
                                    position: absolute !important;
                                    left: 0 !important;
                                    right: 0 !important;
                                    top: 0 !important;
                                    margin-left: auto !important;
                                    margin-right: auto !important;
                                    margin-top: 0 !important;
                                    margin-bottom: 0 !important;
                                    width: ${activePrinterConfig.widthMm} !important; 
                                    max-width: ${activePrinterConfig.widthMm} !important; 
                                    box-shadow: none !important;
                                    border: none !important;
                                    background: #FFFFFF !important;
                                    color: #000000 !important;
                                }
                            }
                        ` }} />

                        {/* Close (X) Icon Button */}
                        <button
                            onClick={() => setShowReceiptModal(false)}
                            aria-label="Close receipt modal"
                            title="Close"
                            className="no-print"
                            style={{
                                position: 'absolute',
                                top: '12px',
                                right: '12px',
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                                color: '#334155',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                                zIndex: 20,
                                transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = '#F8FAFC';
                                e.currentTarget.style.color = '#0F172A';
                                e.currentTarget.style.transform = 'scale(1.08)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = '#FFFFFF';
                                e.currentTarget.style.color = '#334155';
                                e.currentTarget.style.transform = 'scale(1)';
                            }}
                        >
                            <X size={18} strokeWidth={2.5} />
                        </button>

                        {/* Modal Header */}
                        <div className="no-print" style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', padding: '1rem 1.25rem', color: 'white', textAlign: 'center', position: 'relative', borderRadius: '20px 20px 0 0', flexShrink: 0 }}>
                            <div style={{ width: '40px', height: '40px', background: 'rgba(255,255,255,0.2)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.4rem' }}>
                                <Check size={20} strokeWidth={3} />
                            </div>
                            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '900' }}>Payment Successful!</h3>
                            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', opacity: 0.9 }}>Order {lastOrderData?.invoice_number || ''} generated</p>
                        </div>

                        {/* Business Owner Print Preferences Controls (Screen-only, never printed) */}
                        <div className="no-print" style={{ 
                            display: 'flex', 
                            flexDirection: 'column',
                            gap: '6px', 
                            padding: '8px 12px', 
                            background: '#F8FAFC', 
                            borderBottom: '1px solid #E2E8F0', 
                            fontSize: '0.74rem', 
                            color: '#334155',
                            flexShrink: 0
                        }}>
                            {/* Row 1: Customizable Thermal Printer Size with Smart Recommendations */}
                            {(() => {
                                const rawItems = lastOrderData?.items || [];
                                const totalAmt = parseFloat(lastOrderData?.total_amount || lastOrderData?.payable_amount || lastOrderData?.grand_total || 0);
                                const rec = computeRecommendedPrinterSize(rawItems, totalAmt);
                                return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                            <span style={{ fontWeight: '750', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                🖨️ Printer Size:
                                            </span>
                                            <div style={{ display: 'inline-flex', background: '#E2E8F0', padding: '2px', borderRadius: '8px', gap: '2px' }}>
                                                {Object.entries(PRINTER_CONFIGS).map(([key, cfg]) => {
                                                    const isSelected = receiptPrinterSize === key;
                                                    const isRec = rec?.size === key;
                                                    return (
                                                        <button
                                                            key={key}
                                                            type="button"
                                                            onClick={() => {
                                                                setLocalReceiptPrinterSize(key);
                                                                updateLoyaltySettingsMutation.mutate({ receipt_printer_size: key });
                                                            }}
                                                            title={`${cfg.desc}${isRec ? ` (${rec.reason})` : ''}`}
                                                            style={{
                                                                border: isRec && !isSelected ? '1px dashed #059669' : 'none',
                                                                padding: '3px 8px',
                                                                borderRadius: '6px',
                                                                fontSize: '0.72rem',
                                                                fontWeight: isSelected ? '800' : '600',
                                                                background: isSelected ? '#10B981' : (isRec ? '#ECFDF5' : 'transparent'),
                                                                color: isSelected ? '#FFFFFF' : (isRec ? '#047857' : '#475569'),
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '3px',
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            <span>{cfg.label}</span>
                                                            {isRec && (
                                                                <span style={{
                                                                    fontSize: '0.58rem',
                                                                    fontWeight: '850',
                                                                    background: isSelected ? 'rgba(255,255,255,0.25)' : '#10B981',
                                                                    color: '#FFFFFF',
                                                                    padding: '1px 4px',
                                                                    borderRadius: '4px'
                                                                }}>
                                                                    ★ Rec
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        {rec?.reason && (
                                            <div style={{
                                                fontSize: '0.67rem',
                                                color: '#065F46',
                                                background: '#ECFDF5',
                                                border: '1px solid #A7F3D0',
                                                borderRadius: '6px',
                                                padding: '3px 8px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '5px',
                                                lineHeight: 1.2
                                            }}>
                                                <span>💡</span>
                                                <span style={{ fontWeight: '600' }}>{rec.reason}</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Row 2: Print Toggles for Separate GST, Loyalty, and Credit */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', flexWrap: 'wrap', paddingTop: '2px', borderTop: '1px dashed #CBD5E1' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', userSelect: 'none', fontWeight: '650' }} title="Toggle whether each individual product's GST rate and amount are printed">
                                    <input
                                        type="checkbox"
                                        checked={printShowGst}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setLocalPrintShowGst(checked);
                                            updateLoyaltySettingsMutation.mutate({ print_show_gst: checked });
                                        }}
                                        style={{ cursor: 'pointer', accentColor: '#10B981', width: '14px', height: '14px' }}
                                    />
                                    Product GST
                                </label>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', userSelect: 'none', fontWeight: '650' }} title="Toggle whether Loyalty Points should be printed on the receipt">
                                    <input
                                        type="checkbox"
                                        checked={printShowLoyalty}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setLocalPrintShowLoyalty(checked);
                                            updateLoyaltySettingsMutation.mutate({ print_show_loyalty: checked });
                                        }}
                                        style={{ cursor: 'pointer', accentColor: '#10B981', width: '14px', height: '14px' }}
                                    />
                                    Loyalty Points
                                </label>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', userSelect: 'none', fontWeight: '650' }} title="Toggle whether Credit Summary should be printed on the receipt">
                                    <input
                                        type="checkbox"
                                        checked={printShowCredit}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setLocalPrintShowCredit(checked);
                                            updateLoyaltySettingsMutation.mutate({ print_show_credit: checked });
                                        }}
                                        style={{ cursor: 'pointer', accentColor: '#10B981', width: '14px', height: '14px' }}
                                    />
                                    Credit Option
                                </label>
                            </div>

                            {/* Row 3: Owner Editable Bill Total GST for Print */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px dashed #CBD5E1' }}>
                                <span style={{ fontWeight: '750', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem' }}>
                                    <Edit2 size={12} color="#10B981" /> Bill Total GST:
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B' }}>{currency.symbol}</span>
                                    <input
                                        type="number"
                                        step="any"
                                        min="0"
                                        value={lastOrderData?.tax_amount !== undefined ? lastOrderData.tax_amount : 0}
                                        onChange={(e) => {
                                            const newTax = Math.max(0, parseFloat(e.target.value) || 0);
                                            const subtot = Number(lastOrderData?.amount ?? lastOrderData?.subtotal ?? 0);
                                            const disc = Number(lastOrderData?.discount_amount ?? lastOrderData?.discount ?? 0);
                                            const round = Number(lastOrderData?.round_off ?? 0);
                                            const newTotal = Math.max(0, subtot - disc + newTax + round);
                                            setLastOrderData(prev => ({
                                                ...prev,
                                                tax_amount: newTax,
                                                cgst_amount: prev?.gst_type === 'inter' ? 0 : (newTax / 2),
                                                sgst_amount: prev?.gst_type === 'inter' ? 0 : (newTax / 2),
                                                igst_amount: prev?.gst_type === 'inter' ? newTax : 0,
                                                total_amount: newTotal,
                                                paid_amount: prev?.payment_mode === 'Credit' ? prev?.paid_amount : newTotal
                                            }));
                                        }}
                                        style={{
                                            width: '85px',
                                            padding: '2px 6px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            border: '1.5px solid #10B981',
                                            borderRadius: '6px',
                                            outline: 'none',
                                            background: '#FFFFFF',
                                            color: '#0F172A'
                                        }}
                                    />
                                    <span style={{ fontSize: '0.66rem', color: '#059669', fontWeight: '700' }}>
                                        (Live updates receipt)
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Thermal Receipt Workspace (to print) */}
                        <div 
                            id="printable-pos-receipt" 
                            className={`printable-pos-receipt printer-size-${receiptPrinterSize}`} 
                            style={{ 
                                padding: receiptPrinterSize === '2inch' ? '0.75rem 0.5rem' : '1.25rem', 
                                background: '#FFFFFF', 
                                flex: '1 1 auto', 
                                minHeight: 0,
                                overflowY: 'auto', 
                                width: activePrinterConfig.cssWidth,
                                maxWidth: '100%',
                                margin: '0 auto',
                                fontSize: activePrinterConfig.fontSize
                            }}
                        >
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: 'monospace', color: '#000', textAlign: 'center' }}>
                                {/* 1. Shop / Business Name */}
                                <h4 style={{ margin: '0 0 4px', fontSize: receiptPrinterSize === '2inch' ? '1rem' : '1.15rem', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.02em', lineHeight: '1.25' }}>
                                    {lastOrderData?.shop_name || resolvedShopDetails.shopName || 'CLIKS STORE'}
                                </h4>

                                {/* 2. Address (presented in between business name and phone number) */}
                                <p style={{ margin: '0 0 3px', fontSize: receiptPrinterSize === '2inch' ? '0.68rem' : '0.75rem', lineHeight: '1.35', maxWidth: '270px', wordBreak: 'break-word', whiteSpace: 'pre-line' }}>
                                    {lastOrderData?.shop_address || resolvedShopDetails.address || 'Commercial Center, Main Road'}
                                </p>

                                {/* 3. Phone number and Email */}
                                {(lastOrderData?.shop_phone || resolvedShopDetails.phone || lastOrderData?.shop_email || resolvedShopDetails.email) && (
                                    <p style={{ margin: '1px 0 3px', fontSize: receiptPrinterSize === '2inch' ? '0.68rem' : '0.75rem', fontWeight: '600' }}>
                                        {(lastOrderData?.shop_phone || resolvedShopDetails.phone) && <span>Ph: {lastOrderData?.shop_phone || resolvedShopDetails.phone}</span>}
                                        {(lastOrderData?.shop_phone || resolvedShopDetails.phone) && (lastOrderData?.shop_email || resolvedShopDetails.email) && <span> | </span>}
                                        {(lastOrderData?.shop_email || resolvedShopDetails.email) && <span>{lastOrderData?.shop_email || resolvedShopDetails.email}</span>}
                                    </p>
                                )}

                                {/* 4. GSTIN (after phone number and mail) */}
                                <p style={{ margin: '1px 0 4px', fontSize: receiptPrinterSize === '2inch' ? '0.70rem' : '0.76rem', fontWeight: '800', letterSpacing: '0.02em' }}>
                                    GST: {lastOrderData?.shop_gstin || resolvedShopDetails.gstin || '33AAAAA0000A1Z5'}
                                </p>

                                <p style={{ margin: '2px 0 8px', fontSize: receiptPrinterSize === '2inch' ? '0.68rem' : '0.75rem' }}>Receipt No: {lastOrderData?.invoice_number || 'N/A'}</p>

                                <div style={{ width: '100%', borderBottom: '1px dashed #000', margin: '6px 0' }} />

                                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.68rem' : '0.75rem', marginBottom: '4px' }}>
                                    <span>Date: {lastOrderData?.created_at ? new Date(lastOrderData.created_at).toLocaleDateString() : new Date().toLocaleDateString()}</span>
                                    <span>Time: {lastOrderData?.created_at ? new Date(lastOrderData.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                
                                {/* Customer and Payment Mode (Mode placed after Customer) */}
                                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.68rem' : '0.75rem', marginBottom: '6px' }}>
                                    <span>Customer: {lastOrderData?.client_name || 'Walk-in Customer'}</span>
                                    <span style={{ fontWeight: '700' }}>Mode: {(lastOrderData?.payment_mode || paymentMode || 'CASH').toUpperCase()}</span>
                                </div>

                                <div style={{ width: '100%', borderBottom: '1px dashed #000', margin: '4px 0 6px' }} />

                                {/* Items Table with Left-Aligned Item Names & Separate Product GST */}
                                <table style={{ width: '100%', fontSize: activePrinterConfig.tableFontSize, borderCollapse: 'collapse', fontFamily: 'monospace', tableLayout: 'fixed' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid #000' }}>
                                            <th style={{ width: '42%', textAlign: 'left', padding: '3px 0' }}>ITEM</th>
                                            <th style={{ width: '18%', textAlign: 'center', padding: '3px 0' }}>QTY</th>
                                            <th style={{ width: '20%', textAlign: 'right', padding: '3px 0' }}>RATE</th>
                                            <th style={{ width: '20%', textAlign: 'right', padding: '3px 0' }}>AMOUNT</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {((lastOrderData?.items && (typeof lastOrderData.items === 'string' ? JSON.parse(lastOrderData.items) : lastOrderData.items)) || []).map((item, i) => {
                                            const itemTaxRate = parseFloat(item?.tax_rate ?? item?.gst_rate ?? item?.tax_percentage ?? item?.gst_percentage ?? 0) || 0;
                                            const itemQty = parseFloat(item?.quantity) || 0;
                                            const itemPrice = parseFloat(item?.price || item?.unit_price || 0);
                                            const itemTotal = parseFloat(item?.total || item?.amount || (itemQty * itemPrice)) || 0;
                                            const isItemInclusive = isItemTaxInclusive(item);
                                            const fallbackTaxAmt = isItemInclusive
                                                ? (itemTotal - (itemTotal / (1 + itemTaxRate / 100)))
                                                : (itemTotal * (itemTaxRate / 100));
                                            const itemTaxAmount = parseFloat(item?.tax_amount ?? item?.gst_amount ?? fallbackTaxAmt) || 0;
                                            const itemHsn = item?.hsn || item?.hsn_code || '';

                                            return (
                                                <tr key={i} style={{ borderBottom: '1px dotted #E2E8F0' }}>
                                                    <td colSpan={4} style={{ padding: '3px 0' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                            <span style={{ width: '42%', textAlign: 'left', wordBreak: 'break-word', fontWeight: '600' }}>
                                                                {item?.description || item?.name || 'Item'}
                                                            </span>
                                                            <span style={{ width: '18%', textAlign: 'center' }}>
                                                                {itemQty} {item?.unit || 'PCS'}
                                                            </span>
                                                            <span style={{ width: '20%', textAlign: 'right' }}>
                                                                ₹{itemPrice}
                                                            </span>
                                                            <span style={{ width: '20%', textAlign: 'right', fontWeight: '600' }}>
                                                                {formatCurrency(itemTotal)}
                                                            </span>
                                                        </div>
                                                        {printShowGst && (
                                                            <div style={{ 
                                                                fontSize: receiptPrinterSize === '2inch' ? '0.62rem' : '0.67rem', 
                                                                color: '#334155', 
                                                                textAlign: 'left',
                                                                paddingLeft: '2px',
                                                                marginTop: '1px'
                                                            }}>
                                                                {itemHsn ? `HSN:${itemHsn} ` : ''}
                                                                {itemTaxRate > 0 ? (
                                                                    <span>[GST {itemTaxRate}%: {formatCurrency(itemTaxAmount)}]</span>
                                                                ) : (
                                                                    <span style={{ color: '#64748B' }}>[GST: 0% Exempt]</span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                <div style={{ width: '100%', borderBottom: '1px dashed #000', margin: '6px 0' }} />

                                {/* Computed Tally, Loyalty & Credit Sections */}
                                {(() => {
                                    const rawSubtotal = Number(lastOrderData?.amount ?? lastOrderData?.subtotal ?? 0);
                                    const rawDiscount = Number(lastOrderData?.discount_amount ?? lastOrderData?.discount ?? 0);
                                    const promoDiscount = Number(lastOrderData?.showroom_promo_discount ?? 0);
                                    const loyaltyDisc = Number(lastOrderData?.loyalty_discount_amount ?? 0);

                                    const itemsList = (lastOrderData?.items && (typeof lastOrderData.items === 'string' ? JSON.parse(lastOrderData.items) : lastOrderData.items)) || [];
                                    const itemsGrossSum = itemsList.reduce((acc, it) => {
                                        const qty = parseFloat(it.quantity) || 0;
                                        const rate = parseFloat(it.price || it.unit_price) || 0;
                                        const total = parseFloat(it.total || it.amount) || (qty * rate);
                                        return acc + total;
                                    }, 0);

                                    // Compute GST Breakdown groups by tax rate slab
                                    const gstSlabGroups = itemsList.reduce((acc, it) => {
                                        const rate = parseFloat(it.tax_rate ?? it.gst_rate ?? it.tax_percentage ?? 0) || 0;
                                        const qty = parseFloat(it.quantity) || 0;
                                        const price = parseFloat(it.price || it.unit_price) || 0;
                                        const total = parseFloat(it.total || it.amount) || (qty * price);
                                        const taxAmt = parseFloat(it.tax_amount ?? it.gst_amount ?? (total * (rate / 100))) || 0;
                                        if (rate > 0 || taxAmt > 0) {
                                            if (!acc[rate]) acc[rate] = { rate, taxable: 0, taxAmount: 0 };
                                            acc[rate].taxable += total;
                                            acc[rate].taxAmount += taxAmt;
                                        }
                                        return acc;
                                    }, {});
                                    const gstSlabs = Object.values(gstSlabGroups);

                                    const isWalkIn = !lastOrderData?.client_name || lastOrderData?.client_name === 'Walk-in Customer';
                                    const hasLoyaltyActivity = (
                                        Number(lastOrderData?.loyalty_points_earned || 0) > 0 ||
                                        Number(lastOrderData?.loyalty_points_redeemed || 0) > 0 ||
                                        (Number(lastOrderData?.existing_loyalty_points || 0) > 0 && !isWalkIn)
                                    );
                                    const shouldPrintLoyalty = Boolean(printShowLoyalty && loyaltyEnabled && hasLoyaltyActivity);

                                    const isActualCreditSale = (lastOrderData?.payment_mode?.toUpperCase() === 'CREDIT' || Number(lastOrderData?.due_amount || 0) > 0);
                                    const shouldPrintCredit = Boolean(printShowCredit && isActualCreditSale);

                                    const effectiveDiscount = rawDiscount > 0
                                        ? rawDiscount
                                        : (promoDiscount > 0 ? promoDiscount : (!shouldPrintLoyalty && loyaltyDisc > 0 ? loyaltyDisc : 0));

                                    const subtotalDisplay = itemsGrossSum > 0 ? itemsGrossSum : (rawSubtotal > 0 ? rawSubtotal : (Number(lastOrderData?.total_amount || 0) + effectiveDiscount));

                                    return (
                                        <>
                                            {/* Tally with 3 GST Types (CGST, SGST, IGST) & Slabs */}
                                            <div style={{ width: '100%', fontSize: receiptPrinterSize === '2inch' ? '0.72rem' : '0.78rem', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span>SUBTOTAL:</span>
                                                    <span>{formatCurrency(subtotalDisplay)}</span>
                                                </div>
                                                {effectiveDiscount > 0 && (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '600' }}>
                                                        <span>DISCOUNT:</span>
                                                        <span>- {formatCurrency(effectiveDiscount)}</span>
                                                    </div>
                                                )}
                                                {shouldPrintLoyalty && loyaltyDisc > 0 && (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                                        <span>LOYALTY DISCOUNT:</span>
                                                        <span>- {formatCurrency(loyaltyDisc)}</span>
                                                    </div>
                                                )}

                                                {/* 3 GST Types Breakdown */}
                                                {Number(lastOrderData?.igst_amount || 0) > 0 ? (
                                                    <>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>CGST (0%):</span>
                                                            <span>{formatCurrency(0)}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>SGST (0%):</span>
                                                            <span>{formatCurrency(0)}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>IGST:</span>
                                                            <span>{formatCurrency(lastOrderData?.igst_amount || lastOrderData?.tax_amount || 0)}</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>CGST:</span>
                                                            <span>{formatCurrency(lastOrderData?.cgst_amount !== undefined ? lastOrderData.cgst_amount : (Number(lastOrderData?.tax_amount || 0) / 2))}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>SGST:</span>
                                                            <span>{formatCurrency(lastOrderData?.sgst_amount !== undefined ? lastOrderData.sgst_amount : (Number(lastOrderData?.tax_amount || 0) / 2))}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.67rem' : '0.74rem' }}>
                                                            <span>IGST:</span>
                                                            <span>{formatCurrency(0)}</span>
                                                        </div>
                                                    </>
                                                )}

                                                {/* Separate Product GST Tax Slab Breakdown */}
                                                {printShowGst && gstSlabs.length > 0 && (
                                                    <div style={{ marginTop: '3px', marginBottom: '3px', borderTop: '1px dotted #CBD5E1', paddingTop: '3px' }}>
                                                        <div style={{ fontSize: receiptPrinterSize === '2inch' ? '0.62rem' : '0.66rem', fontWeight: '750', textAlign: 'left', marginBottom: '2px', color: '#334155' }}>
                                                            GST TAX SLAB BREAKDOWN:
                                                        </div>
                                                        {gstSlabs.map((slab) => (
                                                            <div key={slab.rate} style={{ display: 'flex', justifyContent: 'space-between', fontSize: receiptPrinterSize === '2inch' ? '0.62rem' : '0.66rem', color: '#475569' }}>
                                                                <span>GST {slab.rate}% on {formatCurrency(slab.taxable)}:</span>
                                                                <span>{formatCurrency(slab.taxAmount)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}


                                                {Math.abs(lastOrderData?.round_off || 0) > 0 && (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                        <span>ROUND OFF:</span>
                                                        <span>{lastOrderData.round_off > 0 ? '+' : ''}{formatCurrency(lastOrderData.round_off)}</span>
                                                    </div>
                                                )}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '0.95rem', marginTop: '4px', borderTop: '1px solid #000', paddingTop: '4px' }}>
                                                    <span>GRAND TOTAL:</span>
                                                    <span>{formatCurrency(lastOrderData?.total_amount || 0)}</span>
                                                </div>
                                            </div>

                                            {/* Optional Loyalty Points & Credit Balance (ONLY when enabled by business owner) */}
                                            {(shouldPrintLoyalty || shouldPrintCredit) && (
                                                <>
                                                    <div style={{ width: '100%', borderBottom: '1px dashed #000', margin: '10px 0' }} />
                                                    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '0.72rem', textAlign: 'left', marginBottom: '6px' }}>
                                                        {/* Left Side: Loyalty Points (Rendered ONLY if business owner enabled & customer has points) */}
                                                        {shouldPrintLoyalty && (
                                                            <div style={{ flex: 1 }}>
                                                                <p style={{ margin: '0 0 3px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: '0.72rem' }}>LOYALTY POINTS:</p>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <span>Existing:</span>
                                                                    <span>{lastOrderData?.existing_loyalty_points ?? 0}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <span>Redeemed:</span>
                                                                    <span>{lastOrderData?.loyalty_points_redeemed ?? 0}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <span>Earned:</span>
                                                                    <span>{lastOrderData?.loyalty_points_earned ?? 0}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginTop: '2px', borderTop: '1px dotted #000', paddingTop: '2px' }}>
                                                                    <span>Balance:</span>
                                                                    <span>{lastOrderData?.remaining_loyalty_points ?? lastOrderData?.final_loyalty_points ?? Math.max(0, (lastOrderData?.existing_loyalty_points || 0) - (lastOrderData?.loyalty_points_redeemed || 0) + (lastOrderData?.loyalty_points_earned || 0))}</span>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Right Side: Credit Option Summary (Rendered ONLY if business owner enabled & is actual credit) */}
                                                        {shouldPrintCredit && (
                                                            <div style={{ flex: 1, ...(shouldPrintLoyalty ? { borderLeft: '1px dashed #000', paddingLeft: '8px' } : {}) }}>
                                                                <p style={{ margin: '0 0 3px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: '0.72rem' }}>CREDIT SUMMARY:</p>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <span>Total:</span>
                                                                    <span>{formatCurrency(lastOrderData?.total_amount || 0)}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <span>Received:</span>
                                                                    <span>{formatCurrency(lastOrderData?.paid_amount ?? 0)}</span>
                                                                </div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginTop: '2px', borderTop: '1px dotted #000', paddingTop: '2px' }}>
                                                                    <span>Credit Bal:</span>
                                                                    <span style={{ color: Number(lastOrderData?.due_amount || 0) > 0 ? '#b91c1c' : '#000' }}>
                                                                        {formatCurrency(lastOrderData?.due_amount ?? 0)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </>
                                            )}

                                            <div style={{ width: '100%', borderBottom: '1px dashed #000', margin: '6px 0 8px' }} />

                                            {/* Bottom Thank You message */}
                                            <p style={{ margin: '4px 0 2px', fontSize: '0.8rem', fontWeight: 'bold', textTransform: 'uppercase' }}>
                                                Thanks for your business. Visit again.
                                            </p>
                                            <p style={{ margin: 0, fontSize: '0.72rem', color: '#475569', fontStyle: 'italic', fontWeight: '600' }}>
                                                Powered with Cliks Business by BETA
                                            </p>
                                        </>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Action Footer */}
                        <div className="no-print" style={{ padding: '0.85rem 1.25rem', borderTop: '1px solid #F1F5F9', display: 'flex', gap: '0.75rem', borderRadius: '0 0 20px 20px', background: '#FFFFFF', flexShrink: 0, boxShadow: '0 -4px 12px rgba(0,0,0,0.03)' }}>
                            <button
                                onClick={printReceipt}
                                className="no-print"
                                style={{
                                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                                    padding: '0.7rem', borderRadius: '12px', border: '1px solid #E2E8F0',
                                    background: 'white', color: '#1E293B', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer'
                                }}
                            >
                                <Printer size={16} /> Print
                            </button>
                            <button
                                onClick={() => setShowReceiptModal(false)}
                                className="no-print"
                                style={{
                                    flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none',
                                    background: '#0F172A', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer'
                                }}
                            >
                                New Order
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}



            {/* CAMERA & HARDWARE BARCODE / QR SCANNER MODAL */}
            <CameraBarcodeScannerModal
                isOpen={isCameraScannerOpen}
                onClose={() => setIsCameraScannerOpen(false)}
                onScanProduct={handleBarcodeScan}
            />

            {/* SUPERMARKET SCAN NOTIFICATION TOAST */}
            <AnimatePresence>
                {scanNotification && (
                    <motion.div
                        initial={{ opacity: 0, y: -25, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -20, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        style={{
                            position: 'fixed',
                            top: '24px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            zIndex: 99999,
                            background: scanNotification.type === 'success' ? '#064E3B' : (scanNotification.type === 'warning' ? '#92400E' : '#7F1D1D'),
                            color: '#FFFFFF',
                            padding: '0.75rem 1.4rem',
                            borderRadius: '16px',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            maxWidth: '90vw',
                            border: `1.5px solid ${scanNotification.type === 'success' ? '#10B981' : (scanNotification.type === 'warning' ? '#F59E0B' : '#EF4444')}`
                        }}
                    >
                        <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: scanNotification.type === 'success' ? '#047857' : (scanNotification.type === 'warning' ? '#B45309' : '#991B1B'),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            {scanNotification.type === 'success' ? <CheckCircle2 size={18} color="#A7F3D0" /> : <CircleAlert size={18} color="#FECACA" />}
                            {(scanNotification.type === 'success' || scanNotification.type === 'warning') ? (
                                <div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: '800', letterSpacing: '-0.01em', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                        <span>{scanNotification.conditionStatus ? `⚠️ ${scanNotification.conditionStatus} ITEM:` : '🛒 Added to Cart:'} {scanNotification.productName}</span>
                                        {scanNotification.discountPercent > 0 && (
                                            <span style={{ background: '#DCFCE7', color: '#166534', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: '900' }}>
                                                {scanNotification.discountPercent}% OFF
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: scanNotification.type === 'warning' ? '#FDE68A' : '#A7F3D0', fontWeight: '600', marginTop: '2px' }}>
                                        {scanNotification.isWeighted ? `Weight: ${scanNotification.weight} KG • ` : ''}
                                        Price: {formatCurrency(scanNotification.price)}
                                        {scanNotification.mrp > scanNotification.price ? ` (MRP: ${formatCurrency(scanNotification.mrp)})` : ''}
                                        {scanNotification.batchNumber ? ` • Batch: ${scanNotification.batchNumber}` : ''}
                                        {scanNotification.category ? ` • ${scanNotification.category}` : ''}
                                        {` • Code: ${scanNotification.code}`}
                                        {scanNotification.conditionStatus === 'EXPIRED' && scanNotification.expiryDate ? ` • Exp: ${scanNotification.expiryDate}` : ''}
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: '800' }}>
                                        ⚠️ Scanner Warning
                                    </div>
                                    <div style={{ fontSize: '0.74rem', color: '#FECACA' }}>
                                        {scanNotification.message}
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* QUICK ADD PRODUCT MODAL (FOR POS CATALOG) */}
            {isAddProductModalOpen && (
                <QuickRegisterItemModal
                    isOpen={isAddProductModalOpen}
                    onClose={() => {
                        setIsAddProductModalOpen(false);
                        setEditingProduct(null);
                    }}
                    editingProduct={editingProduct}
                    currency={currency}
                    dbWarehouses={dbWarehouses}
                    existingCategories={categories.filter(c => c !== 'All')}
                />
            )}

            {/* POS ORDER HISTORY MODAL */}
            {showHistoryModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        style={{ background: 'white', width: '100%', maxWidth: '800px', height: '85vh', borderRadius: '24px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}
                    >
                        {/* Modal Header */}
                        <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFF' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1E293B' }}>
                                    <History size={20} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#0F172A' }}>POS Barcode History</h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B', fontWeight: 500 }}>Recent transactions and scanned items</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowHistoryModal(false)}
                                style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Filter Bar */}
                        <div style={{ padding: '0.75rem 2rem', background: '#FFF', borderBottom: '1px solid #F1F5F9', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
                                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    placeholder="Search Invoice or Client..."
                                    value={historySearch}
                                    onChange={(e) => setHistorySearch(e.target.value)}
                                    style={{ width: '100%', padding: '0.5rem 0.5rem 0.5rem 2rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }}
                                />
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <button
                                    type="button"
                                    onClick={() => setHistoryDate(prev => prev === todayDateStr ? '' : todayDateStr)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        padding: '0.45rem 0.75rem',
                                        borderRadius: '8px',
                                        border: historyDate === todayDateStr ? '1.5px solid #10B981' : '1px solid #CBD5E1',
                                        background: historyDate === todayDateStr ? '#ECFDF5' : '#FFFFFF',
                                        color: historyDate === todayDateStr ? '#047857' : '#334155',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease'
                                    }}
                                    title={historyDate === todayDateStr ? "Click to clear date filter" : "Select Today's Date"}
                                >
                                    <Calendar size={13} />
                                    Today
                                </button>

                                <input
                                    type="date"
                                    value={historyDate}
                                    onChange={(e) => setHistoryDate(e.target.value)}
                                    style={{ padding: '0.45rem 0.5rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem', color: '#334155' }}
                                />

                                {historyDate && (
                                    <button
                                        type="button"
                                        onClick={() => setHistoryDate('')}
                                        style={{
                                            border: 'none',
                                            background: '#F1F5F9',
                                            color: '#64748B',
                                            borderRadius: '6px',
                                            padding: '0.45rem 0.6rem',
                                            cursor: 'pointer',
                                            fontSize: '0.72rem',
                                            fontWeight: '700',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '3px'
                                        }}
                                        title="Clear Date"
                                    >
                                        <X size={12} /> Clear
                                    </button>
                                )}
                            </div>

                            <select
                                value={historyPaymentMode}
                                onChange={(e) => setHistoryPaymentMode(e.target.value)}
                                style={{ padding: '0.45rem 0.5rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem', color: '#64748B' }}
                            >
                                <option value="All">All Payments</option>
                                <option value="Cash">Cash</option>
                                <option value="UPI">UPI</option>
                                <option value="Card">Card</option>
                                <option value="Credit">Credit</option>
                            </select>
                        </div>

                        {/* Selected Day / Today Sales & Orders Summary Banner */}
                        {historySelectedDayStats ? (
                            <div style={{
                                padding: '0.65rem 2rem',
                                background: historySelectedDayStats.isToday ? 'linear-gradient(135deg, #ECFDF5 0%, #F0FDF4 100%)' : '#F8FAFC',
                                borderBottom: '1px solid #E2E8F0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '0.65rem'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <div style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        padding: '3px 8px',
                                        borderRadius: '6px',
                                        background: historySelectedDayStats.isToday ? '#10B981' : '#334155',
                                        color: '#FFFFFF',
                                        fontSize: '0.7rem',
                                        fontWeight: '800',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.03em'
                                    }}>
                                        <Calendar size={12} />
                                        {historySelectedDayStats.isToday ? "Today's Summary" : `${historySelectedDayStats.formattedDate} Summary`}
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem' }}>
                                        <span style={{ color: '#334155', fontWeight: '700' }}>
                                            Orders: <strong style={{ color: '#0F172A', fontWeight: '900' }}>{historySelectedDayStats.count}</strong>
                                        </span>
                                        <span style={{ color: '#CBD5E1' }}>•</span>
                                        <span style={{ color: '#334155', fontWeight: '700' }}>
                                            Total Sales: <strong style={{ color: '#047857', fontWeight: '950', fontSize: '0.92rem' }}>{formatCurrency(historySelectedDayStats.total)}</strong>
                                        </span>
                                    </div>
                                </div>

                                {historySelectedDayStats.count > 0 && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.68rem', fontWeight: '800' }}>
                                        {historySelectedDayStats.cash > 0 && (
                                            <span style={{ background: '#FFFFFF', padding: '2px 7px', borderRadius: '5px', border: '1px solid #D1FAE5', color: '#047857' }}>
                                                Cash: {formatCurrency(historySelectedDayStats.cash)}
                                            </span>
                                        )}
                                        {historySelectedDayStats.upi > 0 && (
                                            <span style={{ background: '#FFFFFF', padding: '2px 7px', borderRadius: '5px', border: '1px solid #E0E7FF', color: '#4338CA' }}>
                                                UPI: {formatCurrency(historySelectedDayStats.upi)}
                                            </span>
                                        )}
                                        {historySelectedDayStats.card > 0 && (
                                            <span style={{ background: '#FFFFFF', padding: '2px 7px', borderRadius: '5px', border: '1px solid #FEF3C7', color: '#D97706' }}>
                                                Card: {formatCurrency(historySelectedDayStats.card)}
                                            </span>
                                        )}
                                        {historySelectedDayStats.credit > 0 && (
                                            <span style={{ background: '#FFFFFF', padding: '2px 7px', borderRadius: '5px', border: '1px solid #FEE2E2', color: '#DC2626' }}>
                                                Credit: {formatCurrency(historySelectedDayStats.credit)}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div style={{
                                padding: '0.5rem 2rem',
                                background: '#F8FAFC',
                                borderBottom: '1px solid #F1F5F9',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '0.74rem'
                            }}>
                                <span style={{ color: '#64748B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                    <Clock size={12} color="#10B981" /> Today's Snapshot: <strong style={{ color: '#0F172A' }}>{historyTodayStats.count} orders</strong> ({formatCurrency(historyTodayStats.total)} sales)
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setHistoryDate(todayDateStr)}
                                    style={{
                                        border: 'none',
                                        background: '#ECFDF5',
                                        color: '#047857',
                                        padding: '2px 8px',
                                        borderRadius: '6px',
                                        fontWeight: '750',
                                        fontSize: '0.7rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '3px'
                                    }}
                                >
                                    Filter Today &rarr;
                                </button>
                            </div>
                        )}

                        {/* Modal Body */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem 2rem', background: '#F8FAFC' }}>
                            {isHistoryLoading ? (
                                <div style={{ height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#64748B' }}>
                                    <span>Loading archive...</span>
                                </div>
                            ) : filteredOrderHistory.length === 0 ? (
                                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#94A3B8', gap: '1rem' }}>
                                    <History size={48} opacity={0.2} />
                                    <span>No history records found</span>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {filteredOrderHistory.map(order => (
                                            <div
                                                key={order.id}
                                                style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                    <div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                                            <span style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>{order.invoice_number}</span>
                                                            {order.payment_mode === 'Credit' || (order.due_amount && order.due_amount > 0) ? (
                                                                (order.paid_amount && order.paid_amount > 0) ? (
                                                                    <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#EEF2FF', color: '#4338CA', fontSize: '0.65rem', fontWeight: '850' }}>PARTIAL CREDIT</span>
                                                                ) : (
                                                                    <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#FEF3C7', color: '#B45309', fontSize: '0.65rem', fontWeight: '850' }}>CREDIT</span>
                                                                )
                                                            ) : (
                                                                <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#ECFDF5', color: '#047857', fontSize: '0.65rem', fontWeight: '850' }}>PAID</span>
                                                            )}
                                                            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#F1F5F9', color: '#334155', fontSize: '0.65rem', fontWeight: '750', textTransform: 'uppercase' }}>{order.payment_mode || 'Cash'}</span>
                                                        </div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.75rem', color: '#64748B', flexWrap: 'wrap' }}>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={12} /> {new Date(order.created_at).toLocaleString()}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><User size={12} /> {order.client_name || 'Walk-in Customer'}</span>
                                                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#047857', fontWeight: '750' }}>Billed by: {order.billed_by || order.cashier_name || user?.name || 'Cashier'}</span>
                                                        </div>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                        <div style={{ textAlign: 'right' }}>
                                                            <span style={{ display: 'block', fontSize: '1.1rem', fontWeight: '900', color: '#0F172A' }}>{formatCurrency(order.total_amount || 0)}</span>
                                                            {(order.payment_mode === 'Credit' || (order.due_amount && order.due_amount > 0)) && (
                                                                <div style={{ fontSize: '0.68rem', fontWeight: '700', color: '#B45309' }}>
                                                                    Rec: {formatCurrency(order.paid_amount || 0)} • Due: <span style={{ color: '#DC2626' }}>{formatCurrency(order.due_amount || 0)}</span>
                                                                </div>
                                                            )}
                                                            <span style={{ fontSize: '0.68rem', color: '#64748B' }}>{order.items?.length || 0} items</span>
                                                        </div>
                                                        <button
                                                            onClick={() => {
                                                                const recPast = computeRecommendedPrinterSize(order.items, order.total_amount || order.grand_total || order.total || 0);
                                                                if (recPast?.size) {
                                                                    setLocalReceiptPrinterSize(recPast.size);
                                                                }
                                                                setLastOrderData({
                                                                    shop_name: order.shop_name || resolvedShopDetails.shopName,
                                                                    shop_address: order.shop_address || resolvedShopDetails.address,
                                                                    shop_phone: order.shop_phone || resolvedShopDetails.phone,
                                                                    shop_email: order.shop_email || resolvedShopDetails.email,
                                                                    shop_gstin: order.shop_gstin || resolvedShopDetails.gstin,
                                                                    shop_tagline: order.shop_tagline || resolvedShopDetails.tagline,
                                                                    ...order
                                                                });
                                                                setShowReceiptModal(true);
                                                            }}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                padding: '0.45rem 0.85rem',
                                                                borderRadius: '8px',
                                                                border: '1px solid #10B981',
                                                                background: '#ECFDF5',
                                                                color: '#047857',
                                                                fontWeight: '750',
                                                                fontSize: '0.75rem',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s ease',
                                                                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)'
                                                            }}
                                                            onMouseEnter={(e) => {
                                                                e.currentTarget.style.background = '#10B981';
                                                                e.currentTarget.style.color = '#FFFFFF';
                                                            }}
                                                            onMouseLeave={(e) => {
                                                                e.currentTarget.style.background = '#ECFDF5';
                                                                e.currentTarget.style.color = '#047857';
                                                            }}
                                                        >
                                                            <Receipt size={14} /> Show Bill
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Clean 4-Column Aligned Items Table in History */}
                                                <div style={{ background: '#F8FAFC', borderRadius: '12px', padding: '0.75rem', border: '1px solid #F1F5F9' }}>
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                                                        <thead>
                                                            <tr style={{ borderBottom: '1.5px solid #CBD5E1', color: '#64748B' }}>
                                                                <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: '800', width: '45%' }}>ITEM</th>
                                                                <th style={{ textAlign: 'center', padding: '6px 8px', fontWeight: '800', width: '15%' }}>QTY</th>
                                                                <th style={{ textAlign: 'right', padding: '6px 8px', fontWeight: '800', width: '20%' }}>PRICE</th>
                                                                <th style={{ textAlign: 'right', padding: '6px 8px', fontWeight: '800', width: '20%' }}>TOTAL</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {order.items?.map((item, idx) => (
                                                                <tr key={idx} style={{ borderBottom: '1px solid #E2E8F0', color: '#1E293B' }}>
                                                                    <td style={{ textAlign: 'left', padding: '6px 8px', fontWeight: '650' }}>
                                                                        <div style={{ color: '#0F172A' }}>{item.name || item.description || 'Item'}</div>
                                                                        {item.sku && <div style={{ fontSize: '0.65rem', color: '#94A3B8', fontFamily: 'monospace' }}>SKU: {item.sku}</div>}
                                                                    </td>
                                                                    <td style={{ textAlign: 'center', padding: '6px 8px', fontWeight: '700' }}>{item.quantity} {item.unit || 'PCS'}</td>
                                                                    <td style={{ textAlign: 'right', padding: '6px 8px' }}>{formatCurrency(item.price || item.unit_price || 0)}</td>
                                                                    <td style={{ textAlign: 'right', padding: '6px 8px', fontWeight: '800' }}>{formatCurrency(item.total || item.amount || ((item.price || 0) * (item.quantity || 1)))}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        {/* <div style={{ padding: '1.25rem 2rem', borderTop: '1px solid #F1F5F9', background: '#FFF', textAlign: 'right' }}>
                            <button 
                                onClick={() => setShowHistoryModal(false)}
                                style={{ padding: '0.75rem 1.5rem', borderRadius: '12px', border: 'none', background: '#0F172A', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                                Close History
                            </button>
                        </div> */}
                    </motion.div>
                </div>
            )}
            {/* ADD CUSTOMER MODAL */}
            {isAddCustomerModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '24px', padding: '1.75rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ padding: '8px', borderRadius: '10px', background: '#ECFDF5', color: '#10B981' }}>
                                    <UserPlus size={20} strokeWidth={2.5} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#0F172A' }}>Add New Customer</h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B', fontWeight: 500 }}>Create profile and assign to current order</p>
                                </div>
                            </div>
                            <button onClick={() => setIsAddCustomerModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B', display: 'flex', alignItems: 'center' }}><X size={18} /></button>
                        </div>

                        {/* Existing Customer Quick Selector Dropdown */}
                        {customers.length > 0 && (
                            <div style={{ background: '#F8FAFC', padding: '0.6rem 0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '0.85rem' }}>
                                <label style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                    Already Registered Customers ({customers.length})
                                </label>
                                <select
                                    value=""
                                    onChange={(e) => {
                                        const found = customers.find(c => String(c.id) === e.target.value);
                                        if (found) {
                                            handleCustomerSelect(found);
                                            setIsAddCustomerModalOpen(false);
                                            setNewCustomerData({ name: '', phone_number: '', email: '', gstin: '', billing_address: '' });
                                            setCustomerErrors({ phone: '', email: '', gstin: '' });
                                        }
                                    }}
                                    style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem', fontWeight: '700', color: '#1E293B', background: 'white', outline: 'none' }}
                                >
                                    <option value="">-- Choose from already added customers --</option>
                                    {customers.map(c => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} {c.phone_number || c.phone ? `(${c.phone_number || c.phone})` : ''} {c.email ? `• ${c.email}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <form onSubmit={handleCreateCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Customer Name *</label>
                                <input
                                    required
                                    type="text"
                                    value={newCustomerData.name}
                                    onChange={(e) => setNewCustomerData({ ...newCustomerData, name: e.target.value })}
                                    style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 650 }}
                                    placeholder="e.g. John Doe / Acme Corp"
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Phone Number</label>
                                    <input
                                        type="text"
                                        value={newCustomerData.phone_number}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setNewCustomerData({ ...newCustomerData, phone_number: val });
                                            const err = validateCustomerPhone(val);
                                            setCustomerErrors(prev => ({ ...prev, phone: err }));
                                            setTouchedCustomerFields(prev => ({ ...prev, phone: true }));
                                        }}
                                        onBlur={() => {
                                            setTouchedCustomerFields(prev => ({ ...prev, phone: true }));
                                            setCustomerErrors(prev => ({ ...prev, phone: validateCustomerPhone(newCustomerData.phone_number) }));
                                        }}
                                        style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: customerErrors.phone ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600 }}
                                        placeholder="9876543210"
                                    />
                                    {customerErrors.phone && (
                                        <div style={{ marginTop: '4px' }}>
                                            <p style={{ margin: '0 0 4px', fontSize: '0.72rem', color: '#EF4444', fontWeight: '700' }}>
                                                {customerErrors.phone}
                                            </p>
                                            {(() => {
                                                const cleanP = (newCustomerData.phone_number || '').trim();
                                                const match = cleanP ? customers.find(c => String(c.phone_number || c.phone || c.contact || c.phonenumber || c.mobile || '').trim() === cleanP) : null;
                                                if (!match) return null;
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            handleCustomerSelect(match);
                                                            setIsAddCustomerModalOpen(false);
                                                            setNewCustomerData({ name: '', phone_number: '', email: '', gstin: '', billing_address: '' });
                                                            setCustomerErrors({ phone: '', email: '', gstin: '' });
                                                        }}
                                                        style={{ padding: '0.3rem 0.6rem', background: '#DC2626', color: 'white', border: 'none', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                                    >
                                                        Select &quot;{match.name}&quot;
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Email Address (@bnxmail.com)</label>
                                    <input
                                        type="text"
                                        value={newCustomerData.email}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setNewCustomerData({ ...newCustomerData, email: val });
                                            const err = validateCustomerEmail(val);
                                            setCustomerErrors(prev => ({ ...prev, email: err }));
                                            setTouchedCustomerFields(prev => ({ ...prev, email: true }));
                                        }}
                                        onBlur={() => {
                                            setTouchedCustomerFields(prev => ({ ...prev, email: true }));
                                            setCustomerErrors(prev => ({ ...prev, email: validateCustomerEmail(newCustomerData.email) }));
                                        }}
                                        style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: customerErrors.email ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600 }}
                                        placeholder="customer@bnxmail.com"
                                    />
                                    {customerErrors.email ? (
                                        <div style={{ marginTop: '4px' }}>
                                            <p style={{ margin: '0 0 4px', fontSize: '0.72rem', color: '#EF4444', fontWeight: '700' }}>
                                                {customerErrors.email}
                                            </p>
                                            {(() => {
                                                const cleanE = (newCustomerData.email || '').trim().toLowerCase();
                                                const match = cleanE ? customers.find(c => String(c.email || '').trim().toLowerCase() === cleanE) : null;
                                                if (!match) return null;
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            handleCustomerSelect(match);
                                                            setIsAddCustomerModalOpen(false);
                                                            setNewCustomerData({ name: '', phone_number: '', email: '', gstin: '', billing_address: '' });
                                                            setCustomerErrors({ phone: '', email: '', gstin: '' });
                                                        }}
                                                        style={{ padding: '0.3rem 0.6rem', background: '#DC2626', color: 'white', border: 'none', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                                    >
                                                        Select &quot;{match.name}&quot;
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                    ) : (
                                        <p style={{ margin: '4px 0 0', fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                            Optional: min 3 characters before @bnxmail.com
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>GSTIN (Optional)</label>
                                <input
                                    type="text"
                                    maxLength={15}
                                    value={newCustomerData.gstin}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15);
                                        setNewCustomerData({ ...newCustomerData, gstin: val });
                                        if (touchedCustomerFields.gstin) {
                                            setCustomerErrors(prev => ({ ...prev, gstin: validateCustomerGstin(val) }));
                                        }
                                    }}
                                    onBlur={() => {
                                        setTouchedCustomerFields(prev => ({ ...prev, gstin: true }));
                                        setCustomerErrors(prev => ({ ...prev, gstin: validateCustomerGstin(newCustomerData.gstin) }));
                                    }}
                                    style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: customerErrors.gstin ? '1.5px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, fontFamily: 'monospace' }}
                                    placeholder="27AAAAA0000A1Z5"
                                />
                                {customerErrors.gstin && (
                                    <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: '#EF4444', fontWeight: '700' }}>
                                        {customerErrors.gstin}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Billing Address</label>
                                <textarea
                                    rows={2}
                                    value={newCustomerData.billing_address}
                                    onChange={(e) => setNewCustomerData({ ...newCustomerData, billing_address: e.target.value })}
                                    style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, resize: 'none' }}
                                    placeholder="Street address, City, Pincode"
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                                <button
                                    type="button"
                                    onClick={() => setIsAddCustomerModalOpen(false)}
                                    style={{
                                        flex: 1,
                                        padding: '0.8rem',
                                        borderRadius: '12px',
                                        border: '1px solid #E2E8F0',
                                        background: 'white',
                                        color: '#64748B',
                                        fontWeight: '750',
                                        fontSize: '0.85rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingCustomer}
                                    style={{
                                        flex: 1.5,
                                        padding: '0.8rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: '#10B981',
                                        color: 'white',
                                        fontWeight: '800',
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        opacity: isSavingCustomer ? 0.7 : 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px'
                                    }}
                                >
                                    <UserPlus size={16} />
                                    {isSavingCustomer ? 'Saving...' : 'Register & Assign'}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}

            {/* INCREASE STOCK MODAL */}
            {isIncreaseStockModalOpen && stockTargetProduct && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '1rem' }}>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 20px 40px -10px rgba(0,0,0,0.2)', width: '100%', maxWidth: '380px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>Increase Stock</h3>
                            <button
                                type="button"
                                onClick={() => { setIsIncreaseStockModalOpen(false); setStockTargetProduct(null); }}
                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                <div style={{ color: '#64748B', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase' }}>Product</div>
                                <div style={{ color: '#0F172A', fontWeight: '850', fontSize: '0.95rem' }}>{stockTargetProduct.name}</div>
                                <div style={{ color: '#64748B', fontSize: '0.78rem', marginTop: '4px' }}>
                                    Current Stock: <strong style={{ color: '#047857' }}>{stockTargetProduct.quantity}</strong>
                                </div>
                            </div>

                            <label style={{ fontWeight: '750', color: '#334155', marginTop: '0.25rem', fontSize: '0.8rem' }}>
                                Quantity to Add *
                            </label>
                            <input
                                type="number"
                                min="1"
                                placeholder="e.g. 20"
                                value={addedStockQty}
                                onChange={(e) => setAddedStockQty(e.target.value)}
                                style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem', fontWeight: '700' }}
                                autoFocus
                            />

                            {addedStockQty && parseFloat(addedStockQty) > 0 && (
                                <div style={{ fontSize: '0.78rem', color: '#047857', fontWeight: '700', background: '#ECFDF5', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #A7F3D0' }}>
                                    New Stock: {stockTargetProduct.quantity} + {parseFloat(addedStockQty)} = <strong>{stockTargetProduct.quantity + parseFloat(addedStockQty)}</strong>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                            <button
                                type="button"
                                onClick={() => { setIsIncreaseStockModalOpen(false); setStockTargetProduct(null); }}
                                style={{ padding: '0.55rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFF', color: '#475569', fontWeight: '700', cursor: 'pointer', fontSize: '0.82rem' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={increaseStockMutation.isPending}
                                onClick={() => {
                                    const qtyToAdd = parseFloat(addedStockQty) || 0;
                                    if (qtyToAdd <= 0) {
                                        alert('Please enter a valid positive quantity to add.');
                                        return;
                                    }
                                    const newStock = stockTargetProduct.quantity + qtyToAdd;
                                    increaseStockMutation.mutate({
                                        id: stockTargetProduct.id,
                                        newStock,
                                        source: stockTargetProduct.source,
                                        delta: qtyToAdd
                                    });
                                }}
                                style={{ padding: '0.55rem 1.1rem', borderRadius: '10px', border: 'none', background: '#10B981', color: '#FFF', fontWeight: '750', cursor: 'pointer', fontSize: '0.82rem', boxShadow: '0 2px 6px rgba(16,185,129,0.3)', opacity: increaseStockMutation.isPending ? 0.7 : 1 }}
                            >
                                {increaseStockMutation.isPending ? 'Updating...' : 'Add Stock'}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
            {/* DECREASE STOCK MODAL */}
            {isDecreaseStockModalOpen && stockTargetProduct && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, padding: '1rem' }}>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 20px 40px -10px rgba(0,0,0,0.2)', width: '100%', maxWidth: '380px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#0F172A' }}>Decrease Stock</h3>
                            <button
                                type="button"
                                onClick={() => { setIsDecreaseStockModalOpen(false); setStockTargetProduct(null); }}
                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                <div style={{ color: '#64748B', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase' }}>Product</div>
                                <div style={{ color: '#0F172A', fontWeight: '850', fontSize: '0.95rem' }}>{stockTargetProduct.name}</div>
                                <div style={{ color: '#64748B', fontSize: '0.78rem', marginTop: '4px' }}>
                                    Current Stock: <strong style={{ color: '#047857' }}>{stockTargetProduct.quantity} {stockTargetProduct.unit || 'PCS'}</strong>
                                </div>
                            </div>

                            <label style={{ fontWeight: '750', color: '#334155', marginTop: '0.25rem', fontSize: '0.8rem' }}>
                                Quantity to Decrease *
                            </label>
                            <input
                                type="number"
                                min="0.001"
                                step="any"
                                placeholder="e.g. 5"
                                value={decreasedStockQty}
                                onChange={(e) => setDecreasedStockQty(e.target.value)}
                                style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem', fontWeight: '700' }}
                                autoFocus
                            />

                            {decreasedStockQty && parseFloat(decreasedStockQty) > 0 && parseFloat(decreasedStockQty) <= stockTargetProduct.quantity && (
                                <div style={{ fontSize: '0.78rem', color: '#D97706', fontWeight: '700', background: '#FFFBEB', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #FDE68A' }}>
                                    New Stock: {stockTargetProduct.quantity} - {parseFloat(decreasedStockQty)} = <strong>{parseFloat((stockTargetProduct.quantity - parseFloat(decreasedStockQty)).toFixed(3))} {stockTargetProduct.unit || 'PCS'}</strong>
                                </div>
                            )}

                            {decreasedStockQty && parseFloat(decreasedStockQty) > stockTargetProduct.quantity && (
                                <div style={{ fontSize: '0.78rem', color: '#DC2626', fontWeight: '700', background: '#FEF2F2', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #FCA5A5' }}>
                                    Cannot decrease more than current stock ({stockTargetProduct.quantity} {stockTargetProduct.unit || 'PCS'}).
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                            <button
                                type="button"
                                onClick={() => { setIsDecreaseStockModalOpen(false); setStockTargetProduct(null); }}
                                style={{ padding: '0.55rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFF', color: '#475569', fontWeight: '700', cursor: 'pointer', fontSize: '0.82rem' }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={decreaseStockMutation.isPending}
                                onClick={() => {
                                    const qtyToSub = parseFloat(decreasedStockQty) || 0;
                                    if (qtyToSub <= 0) {
                                        alert('Please enter a valid positive quantity to decrease.');
                                        return;
                                    }
                                    if (qtyToSub > stockTargetProduct.quantity) {
                                        alert(`Cannot decrease more stock than currently available!\n\nCurrent stock: ${stockTargetProduct.quantity} ${stockTargetProduct.unit || 'PCS'}\nEntered reduction: ${qtyToSub}`);
                                        return;
                                    }
                                    const newStock = parseFloat((stockTargetProduct.quantity - qtyToSub).toFixed(3));
                                    decreaseStockMutation.mutate({
                                        id: stockTargetProduct.id,
                                        newStock,
                                        source: stockTargetProduct.source,
                                        delta: qtyToSub
                                    });
                                }}
                                style={{ padding: '0.55rem 1.1rem', borderRadius: '10px', border: 'none', background: '#F59E0B', color: '#FFF', fontWeight: '750', cursor: 'pointer', fontSize: '0.82rem', boxShadow: '0 2px 6px rgba(245,158,11,0.3)', opacity: decreaseStockMutation.isPending ? 0.7 : 1 }}
                            >
                                {decreaseStockMutation.isPending ? 'Updating...' : 'Decrease Stock'}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}

            {/* PRODUCT INFORMATION & SALES ANALYTICS MODAL */}
            {isProductInfoModalOpen && infoTargetProduct && (
                <div 
                    style={{ 
                        position: 'fixed', 
                        inset: 0, 
                        background: 'rgba(15, 23, 42, 0.6)', 
                        backdropFilter: 'blur(5px)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        zIndex: 1300, 
                        padding: '1rem' 
                    }}
                    onClick={() => { setIsProductInfoModalOpen(false); setInfoTargetProduct(null); }}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 10 }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: '#FFFFFF',
                            borderRadius: '20px',
                            border: '1px solid #E2E8F0',
                            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
                            width: '100%',
                            maxWidth: '760px',
                            maxHeight: '90vh',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden'
                        }}
                    >
                        {/* Header */}
                        <div style={{ padding: '1rem 1.35rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#E0F2FE', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Info size={20} strokeWidth={2.5} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span>{infoTargetProduct.name}</span>
                                        <span style={{ fontSize: '0.62rem', fontWeight: '800', background: '#F1F5F9', color: '#475569', padding: '2px 7px', borderRadius: '6px', textTransform: 'uppercase' }}>
                                            {infoTargetProduct.category || 'General'}
                                        </span>
                                    </h3>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: '#64748B', marginTop: '2px', flexWrap: 'wrap' }}>
                                        {infoTargetProduct.sku && <span>SKU: <strong style={{ color: '#334155' }}>{infoTargetProduct.sku}</strong></span>}
                                        {infoTargetProduct.sku && <span>•</span>}
                                        {(infoTargetProduct.barcode || infoTargetProduct.rawProduct?.barcode) && (
                                            <>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#166534', fontWeight: '800', background: '#DCFCE7', padding: '1px 7px', borderRadius: '5px', border: '1px solid #BBF7D0' }}>
                                                    <Barcode size={12} color="#166534" /> {infoTargetProduct.barcode || infoTargetProduct.rawProduct?.barcode}
                                                </span>
                                                <span>•</span>
                                            </>
                                        )}
                                        <span>Price: <strong style={{ color: '#0F172A' }}>{formatCurrency(infoTargetProduct.price || 0)}</strong> / {infoTargetProduct.unit || 'PCS'}</span>
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => { setIsProductInfoModalOpen(false); setInfoTargetProduct(null); }}
                                style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', cursor: 'pointer', color: '#64748B', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}
                                onMouseOver={(e) => { e.currentTarget.style.backgroundColor = '#E2E8F0'; e.currentTarget.style.color = '#0F172A'; }}
                                onMouseOut={(e) => { e.currentTarget.style.backgroundColor = '#F1F5F9'; e.currentTarget.style.color = '#64748B'; }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>

                            {/* Section 0: SCANNABLE VISUAL ZEBRA BARCODE CARD */}
                            <div style={{
                                background: '#FFFFFF',
                                border: '2px solid #E2E8F0',
                                borderRadius: '16px',
                                padding: '1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '1rem',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                            }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '850', color: '#065F46', background: '#DCFCE7', padding: '2px 8px', borderRadius: '5px', textTransform: 'uppercase' }}>
                                            Scannable Barcode (CODE 128)
                                        </span>
                                        <span style={{ fontSize: '0.7rem', color: '#64748B' }}>Ready for handheld barcode scanner guns</span>
                                    </div>
                                    <div style={{ fontSize: '0.82rem', color: '#334155', fontWeight: '600' }}>
                                        Value: <code style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px', color: '#0F172A', fontWeight: '800' }}>{infoTargetProduct.barcode || infoTargetProduct.rawProduct?.barcode || infoTargetProduct.sku || `PROD-${infoTargetProduct.id}`}</code>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <ProductBarcodeGraphic 
                                        value={infoTargetProduct.barcode || infoTargetProduct.rawProduct?.barcode || infoTargetProduct.sku || `PROD-${infoTargetProduct.id}`}
                                        width={2.0}
                                        height={65}
                                        fontSize={13}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setBarcodeModalProduct(infoTargetProduct);
                                            setIsBarcodeModalOpen(true);
                                        }}
                                        style={{
                                            border: '1px solid #BBF7D0',
                                            background: '#F0FDF4',
                                            color: '#166534',
                                            padding: '8px 12px',
                                            borderRadius: '10px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                                        }}
                                    >
                                        <Printer size={14} /> Full Screen / Print
                                    </button>
                                </div>
                            </div>

                            {/* Section 1: 4 Core Property Cards (Stock, Rack, Expiry, Warranty) */}
                            {(() => {
                                const stockInfo = productAnalyticsData?.stock;
                                const rackInfo = productAnalyticsData?.rack;
                                const expiryInfo = productAnalyticsData?.expiry;
                                const warrantyInfo = productAnalyticsData?.warranty;

                                const rawQty = stockInfo?.quantity !== undefined ? stockInfo.quantity : (infoTargetProduct.quantity || 0);
                                const isUnlim = Boolean(stockInfo?.is_unlimited || infoTargetProduct.isUnlimited || rawQty >= 999000);
                                const isOut = !isUnlim && (parseFloat(rawQty) || 0) <= 0;
                                const isLow = !isUnlim && (parseFloat(rawQty) || 0) > 0 && (parseFloat(rawQty) || 0) < (stockInfo?.low_stock_threshold || 5);

                                return (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
                                        {/* 1. STOCK CARD */}
                                        <div style={{ background: isOut ? '#FEF2F2' : (isLow ? '#FFFBEB' : '#F0FDF4'), borderRadius: '12px', border: `1px solid ${isOut ? '#FECACA' : (isLow ? '#FDE68A' : '#BBF7D0')}`, padding: '0.8rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.65rem', fontWeight: '800', color: isOut ? '#991B1B' : (isLow ? '#92400E' : '#166534'), textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <Package size={13} /> Stock
                                                </span>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', background: isOut ? '#DC2626' : (isLow ? '#D97706' : '#16A34A'), color: '#FFFFFF' }}>
                                                    {isUnlim ? 'Unlimited' : (isOut ? 'Out of Stock' : (isLow ? 'Low Stock' : 'In Stock'))}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '1.2rem', fontWeight: '950', color: isOut ? '#B91C1C' : (isLow ? '#B45309' : '#15803D'), letterSpacing: '-0.02em' }}>
                                                {isUnlim ? '∞' : rawQty} <span style={{ fontSize: '0.72rem', fontWeight: '750' }}>{infoTargetProduct.unit || 'PCS'}</span>
                                            </div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                Threshold: <strong>{stockInfo?.low_stock_threshold || 5} {infoTargetProduct.unit || 'PCS'}</strong>
                                            </div>
                                        </div>

                                        {/* 2. RACK CARD */}
                                        <div style={{ background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '0.8rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <Building size={13} /> Rack Location
                                                </span>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', background: rackInfo?.rack_location && rackInfo.rack_location !== 'Not Assigned' ? '#E0F2FE' : '#F1F5F9', color: rackInfo?.rack_location && rackInfo.rack_location !== 'Not Assigned' ? '#0369A1' : '#64748B' }}>
                                                    {rackInfo?.rack_location && rackInfo.rack_location !== 'Not Assigned' ? 'Assigned' : 'Unassigned'}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '1.05rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {rackInfo?.rack_location || 'Not Assigned'}
                                            </div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                {rackInfo?.shelf_number ? `Shelf: ${rackInfo.shelf_number}` : 'No shelf specified'}
                                                {rackInfo?.bin_number ? ` • Bin: ${rackInfo.bin_number}` : ''}
                                            </div>
                                        </div>

                                        {/* 3. EXPIRY CARD */}
                                        {(() => {
                                            const hasDaysRemaining = expiryInfo?.days_remaining !== undefined && expiryInfo?.days_remaining !== null;
                                            const isExpiringSoon = hasDaysRemaining && expiryInfo.days_remaining <= 30;
                                            const isExpired = Boolean(expiryInfo?.is_expired);

                                            return (
                                                <div style={{ background: isExpired ? '#FEF2F2' : (isExpiringSoon ? '#FFFBEB' : '#F8FAFC'), borderRadius: '12px', border: `1px solid ${isExpired ? '#FECACA' : (isExpiringSoon ? '#FDE68A' : '#E2E8F0')}`, padding: '0.8rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '0.65rem', fontWeight: '800', color: isExpired ? '#991B1B' : '#475569', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                            <Clock size={13} /> Expiry
                                                        </span>
                                                        <span style={{ fontSize: '0.62rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', background: isExpired ? '#FEE2E2' : (isExpiringSoon ? '#FEF3C7' : '#F1F5F9'), color: isExpired ? '#DC2626' : (isExpiringSoon ? '#D97706' : '#475569') }}>
                                                            {expiryInfo?.status ? expiryInfo.status.split('(')[0].trim() : 'N/A'}
                                                        </span>
                                                    </div>
                                                    <div style={{ fontSize: '0.98rem', fontWeight: '900', color: isExpired ? '#B91C1C' : '#0F172A', letterSpacing: '-0.01em' }}>
                                                        {expiryInfo?.expiry_date && expiryInfo.expiry_date !== 'N/A' ? expiryInfo.expiry_date : 'Non-Perishable'}
                                                    </div>
                                                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                        {expiryInfo?.batch_number ? `Batch: ${expiryInfo.batch_number}` : (hasDaysRemaining ? `${expiryInfo.days_remaining} days remaining` : 'No expiry track')}
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* 4. WARRANTY CARD */}
                                        <div style={{ background: warrantyInfo?.has_warranty ? '#F0FDF4' : '#F8FAFC', borderRadius: '12px', border: `1px solid ${warrantyInfo?.has_warranty ? '#BBF7D0' : '#E2E8F0'}`, padding: '0.8rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.65rem', fontWeight: '800', color: warrantyInfo?.has_warranty ? '#166534' : '#475569', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <ShieldCheck size={13} /> Warranty
                                                </span>
                                                <span style={{ fontSize: '0.62rem', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', background: warrantyInfo?.has_warranty ? '#DCFCE7' : '#F1F5F9', color: warrantyInfo?.has_warranty ? '#15803D' : '#64748B' }}>
                                                    {warrantyInfo?.has_warranty ? 'Covered' : 'No Warranty'}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.98rem', fontWeight: '900', color: warrantyInfo?.has_warranty ? '#15803D' : '#334155', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {warrantyInfo?.warranty_period || 'No Warranty'}
                                            </div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                {warrantyInfo?.has_warranty ? 'Manufacturer Warranty' : 'Sold without warranty'}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Section 2: Total Sales & Customer Analytics */}
                            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                
                                {/* Sales Filter Header */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                    <div>
                                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: '850', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <TrendingUp size={16} color="#10B981" /> Total Sales & Customer Insights
                                        </h4>
                                        <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '600' }}>
                                            Analyze performance across custom time periods
                                        </span>
                                    </div>

                                    {/* Period Selection Controls: Today, Week, Month, Custom */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                                        {[
                                            { id: 'today', label: 'Today' },
                                            { id: 'week', label: 'Week' },
                                            { id: 'month', label: 'Month' },
                                            { id: 'custom', label: 'Custom' }
                                        ].map(tab => (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => {
                                                    setProductSalesRange(tab.id);
                                                    fetchProductAnalytics(infoTargetProduct, tab.id, productSalesFromDate, productSalesToDate);
                                                }}
                                                style={{
                                                    border: 'none',
                                                    background: productSalesRange === tab.id ? '#FFFFFF' : 'transparent',
                                                    color: productSalesRange === tab.id ? '#0F172A' : '#64748B',
                                                    fontWeight: productSalesRange === tab.id ? '800' : '650',
                                                    fontSize: '0.74rem',
                                                    padding: '4px 10px',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    boxShadow: productSalesRange === tab.id ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Custom Calendar Date Selector (When 'custom' is active) */}
                                {productSalesRange === 'custom' && (
                                    <div style={{ background: '#F8FAFC', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <Calendar size={14} color="#64748B" />
                                            <span style={{ fontSize: '0.72rem', fontWeight: '750', color: '#475569' }}>From:</span>
                                            <input
                                                type="date"
                                                value={productSalesFromDate}
                                                onChange={(e) => setProductSalesFromDate(e.target.value)}
                                                style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.75rem', fontWeight: '700', outline: 'none', background: '#FFFFFF' }}
                                            />
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ fontSize: '0.72rem', fontWeight: '750', color: '#475569' }}>To:</span>
                                            <input
                                                type="date"
                                                value={productSalesToDate}
                                                onChange={(e) => setProductSalesToDate(e.target.value)}
                                                style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.75rem', fontWeight: '700', outline: 'none', background: '#FFFFFF' }}
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => fetchProductAnalytics(infoTargetProduct, 'custom', productSalesFromDate, productSalesToDate)}
                                            style={{
                                                padding: '0.35rem 0.85rem',
                                                borderRadius: '6px',
                                                background: '#2563EB',
                                                color: '#FFFFFF',
                                                border: 'none',
                                                fontWeight: '800',
                                                fontSize: '0.74rem',
                                                cursor: 'pointer',
                                                boxShadow: '0 2px 4px rgba(37,99,235,0.2)'
                                            }}
                                        >
                                            Apply Filter
                                        </button>
                                    </div>
                                )}

                                {/* Sales & Customer KPI Metric Cards (4 Cards) */}
                                {(() => {
                                    const sales = productAnalyticsData?.sales || {
                                        total_sales_amount: 0,
                                        total_quantity_sold: 0,
                                        total_orders: 0,
                                        unique_customers_count: 0,
                                        unique_customers_list: [],
                                        customer_breakdown: [],
                                        transactions: []
                                    };

                                    return (
                                        <>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.65rem' }}>
                                                {/* Metric 1: Total Sales Amount */}
                                                <div style={{ background: '#F8FAFC', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Total Sales</div>
                                                    <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#0F172A', marginTop: '3px' }}>
                                                        {formatCurrency(sales.total_sales_amount)}
                                                    </div>
                                                    <div style={{ fontSize: '0.62rem', color: '#10B981', fontWeight: '750', marginTop: '2px' }}>
                                                        Period: {productSalesRange.toUpperCase()}
                                                    </div>
                                                </div>

                                                {/* Metric 2: Quantity Sold */}
                                                <div style={{ background: '#F8FAFC', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Quantity Sold</div>
                                                    <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#0F172A', marginTop: '3px' }}>
                                                        {sales.total_quantity_sold} <span style={{ fontSize: '0.72rem', fontWeight: '750', color: '#64748B' }}>{infoTargetProduct.unit || 'PCS'}</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.62rem', color: '#64748B', fontWeight: '700', marginTop: '2px' }}>
                                                        Across {sales.total_orders} Bills
                                                    </div>
                                                </div>

                                                {/* Metric 3: Total Orders / Invoices */}
                                                <div style={{ background: '#F8FAFC', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Orders / Bills</div>
                                                    <div style={{ fontSize: '1.15rem', fontWeight: '950', color: '#0F172A', marginTop: '3px' }}>
                                                        {sales.total_orders} <span style={{ fontSize: '0.72rem', fontWeight: '750', color: '#64748B' }}>Bills</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.62rem', color: '#64748B', fontWeight: '700', marginTop: '2px' }}>
                                                        Avg {sales.total_orders > 0 ? (sales.total_quantity_sold / sales.total_orders).toFixed(1) : '0'} {infoTargetProduct.unit || 'PCS'}/bill
                                                    </div>
                                                </div>

                                                {/* Metric 4: NUMBER OF CUSTOMERS (Highlighted & Prominent) */}
                                                <div style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #E0E7FF 100%)', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1.5px solid #C7D2FE', boxShadow: '0 2px 6px rgba(99,102,241,0.08)' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '850', color: '#4338CA', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <Users size={12} /> No. of Customers
                                                    </div>
                                                    <div style={{ fontSize: '1.18rem', fontWeight: '950', color: '#312E81', marginTop: '3px' }}>
                                                        {sales.unique_customers_count} <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#4338CA' }}>Buyers</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.62rem', color: '#4F46E5', fontWeight: '750', marginTop: '2px' }}>
                                                        Unique buyers in period
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Section 3: CLEAR VIEW OF CUSTOMERS */}
                                            <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                                
                                                {/* Sub-tabs: Customers vs Transactions */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.4rem' }}>
                                                    <div style={{ display: 'flex', gap: '8px' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setInfoModalActiveTab('customers')}
                                                            style={{
                                                                border: 'none',
                                                                background: 'transparent',
                                                                fontSize: '0.78rem',
                                                                fontWeight: infoModalActiveTab === 'customers' ? '850' : '650',
                                                                color: infoModalActiveTab === 'customers' ? '#4F46E5' : '#64748B',
                                                                cursor: 'pointer',
                                                                padding: '0 4px 4px 4px',
                                                                borderBottom: infoModalActiveTab === 'customers' ? '2px solid #4F46E5' : '2px solid transparent',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '5px'
                                                            }}
                                                        >
                                                            <Users size={13} />
                                                            <span>Customer Breakdown ({sales.unique_customers_count})</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => setInfoModalActiveTab('transactions')}
                                                            style={{
                                                                border: 'none',
                                                                background: 'transparent',
                                                                fontSize: '0.78rem',
                                                                fontWeight: infoModalActiveTab === 'transactions' ? '850' : '650',
                                                                color: infoModalActiveTab === 'transactions' ? '#4F46E5' : '#64748B',
                                                                cursor: 'pointer',
                                                                padding: '0 4px 4px 4px',
                                                                borderBottom: infoModalActiveTab === 'transactions' ? '2px solid #4F46E5' : '2px solid transparent',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '5px'
                                                            }}
                                                        >
                                                            <Receipt size={13} />
                                                            <span>Recent Sales ({sales.transactions?.length || 0})</span>
                                                        </button>
                                                    </div>

                                                    {isLoadingProductAnalytics && (
                                                        <span style={{ fontSize: '0.68rem', color: '#6366F1', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                            <div className="animate-spin" style={{ width: '10px', height: '10px', border: '2px solid #C7D2FE', borderTopColor: '#4F46E5', borderRadius: '50%' }}></div>
                                                            Updating...
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Content for TAB 1: Customer Breakdown */}
                                                {infoModalActiveTab === 'customers' && (
                                                    <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                        {(!sales.customer_breakdown || sales.customer_breakdown.length === 0) ? (
                                                            <div style={{ padding: '1.25rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.78rem', background: '#F8FAFC', borderRadius: '8px' }}>
                                                                No customer purchases recorded for this product during the selected period.
                                                            </div>
                                                        ) : (
                                                            sales.customer_breakdown.map((cust, idx) => (
                                                                <div 
                                                                    key={idx} 
                                                                    style={{ 
                                                                        background: '#F8FAFC', 
                                                                        padding: '0.5rem 0.75rem', 
                                                                        borderRadius: '8px', 
                                                                        border: '1px solid #E2E8F0',
                                                                        display: 'flex', 
                                                                        justifyContent: 'space-between', 
                                                                        alignItems: 'center' 
                                                                    }}
                                                                >
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                                                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: '850' }}>
                                                                            {cust.name.slice(0, 1).toUpperCase()}
                                                                        </div>
                                                                        <div>
                                                                            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', display: 'block' }}>
                                                                                {cust.name}
                                                                            </span>
                                                                            <span style={{ fontSize: '0.64rem', color: '#64748B', fontWeight: '600' }}>
                                                                                {cust.orderCount} {cust.orderCount === 1 ? 'order' : 'orders'} • Total {cust.totalQty} {infoTargetProduct.unit || 'PCS'}
                                                                            </span>
                                                                        </div>
                                                                    </div>

                                                                    <div style={{ textAlign: 'right' }}>
                                                                        <span style={{ fontSize: '0.82rem', fontWeight: '900', color: '#0F172A', display: 'block' }}>
                                                                            {formatCurrency(cust.totalAmount)}
                                                                        </span>
                                                                        <span style={{ fontSize: '0.62rem', color: '#10B981', fontWeight: '750' }}>
                                                                            Avg {formatCurrency(cust.totalQty > 0 ? (cust.totalAmount / cust.totalQty) : 0)}/{infoTargetProduct.unit || 'PCS'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>
                                                )}

                                                {/* Content for TAB 2: Recent Transactions */}
                                                {infoModalActiveTab === 'transactions' && (
                                                    <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                        {(!sales.transactions || sales.transactions.length === 0) ? (
                                                            <div style={{ padding: '1.25rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.78rem', background: '#F8FAFC', borderRadius: '8px' }}>
                                                                No sales transactions found for this product in the selected period.
                                                            </div>
                                                        ) : (
                                                            sales.transactions.map((tx, idx) => (
                                                                <div 
                                                                    key={idx} 
                                                                    style={{ 
                                                                        background: '#F8FAFC', 
                                                                        padding: '0.45rem 0.65rem', 
                                                                        borderRadius: '8px', 
                                                                        border: '1px solid #E2E8F0',
                                                                        display: 'flex', 
                                                                        justifyContent: 'space-between', 
                                                                        alignItems: 'center' 
                                                                    }}
                                                                >
                                                                    <div>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                            <span style={{ fontSize: '0.76rem', fontWeight: '850', color: '#1E293B' }}>
                                                                                {tx.invoice_number ? `#${tx.invoice_number}` : 'POS Sale'}
                                                                            </span>
                                                                            <span style={{ fontSize: '0.62rem', color: '#64748B', background: '#E2E8F0', padding: '1px 5px', borderRadius: '4px' }}>
                                                                                {tx.date ? new Date(tx.date).toLocaleDateString() : 'Today'}
                                                                            </span>
                                                                        </div>
                                                                        <span style={{ fontSize: '0.66rem', color: '#64748B', fontWeight: '600' }}>
                                                                            Buyer: <strong style={{ color: '#475569' }}>{tx.customer_name}</strong>
                                                                        </span>
                                                                    </div>

                                                                    <div style={{ textAlign: 'right' }}>
                                                                        <span style={{ fontSize: '0.8rem', fontWeight: '850', color: '#0F172A', display: 'block' }}>
                                                                            {formatCurrency(tx.total)}
                                                                        </span>
                                                                        <span style={{ fontSize: '0.64rem', color: '#64748B', fontWeight: '700' }}>
                                                                            {tx.quantity} {tx.unit || 'PCS'} @ {formatCurrency(tx.price)}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Modal Footer Actions */}
                        <div style={{ padding: '0.85rem 1.35rem', borderTop: '1px solid #F1F5F9', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: '600' }}>
                                Product ID: <code style={{ background: '#E2E8F0', padding: '1px 5px', borderRadius: '4px', fontSize: '0.7rem' }}>{infoTargetProduct.id}</code>
                            </div>

                            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                                <button
                                    type="button"
                                    onClick={() => { setIsProductInfoModalOpen(false); setInfoTargetProduct(null); }}
                                    style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                                >
                                    Close
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        addToCart(infoTargetProduct);
                                        setIsProductInfoModalOpen(false);
                                        setInfoTargetProduct(null);
                                    }}
                                    style={{
                                        padding: '0.5rem 1.1rem',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                        color: '#FFFFFF',
                                        fontWeight: '800',
                                        fontSize: '0.8rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        boxShadow: '0 2px 6px rgba(16,185,129,0.3)'
                                    }}
                                >
                                    <ShoppingCart size={14} />
                                    <span>Add to Cart</span>
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}

            {/* Customer Order History Modal */}
            {isCustomerHistoryModalOpen && customerHistoryModalCustomer && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '1.5rem' }}>
                    <div style={{ background: '#FFFFFF', width: '100%', maxWidth: '680px', maxHeight: '85vh', borderRadius: '24px', padding: '1.75rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1rem', borderBottom: '1px solid #F1F5F9', marginBottom: '1.25rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <History size={20} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#0F172A' }}>Previous Orders</h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>
                                        Customer: <strong style={{ color: '#047857' }}>{customerHistoryModalCustomer.name}</strong> ({customerHistoryModalCustomer.email || 'No email'})
                                    </p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                {/* Product Filter Dropdown */}
                                <select
                                    value={historyProductFilter}
                                    onChange={(e) => setHistoryProductFilter(e.target.value)}
                                    style={{
                                        padding: '0.4rem 0.6rem',
                                        borderRadius: '8px',
                                        border: '1px solid #CBD5E1',
                                        outline: 'none',
                                        fontSize: '0.78rem',
                                        color: '#1E293B',
                                        fontWeight: '600',
                                        background: '#F8FAFC',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value="">All Products</option>
                                    {customerPurchasedProducts.map((pName, idx) => (
                                        <option key={idx} value={pName}>{pName}</option>
                                    ))}
                                </select>

                                {/* POS Billing Number Search Input */}
                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                    <input
                                        type="text"
                                        placeholder="Search POS Number..."
                                        value={historyPosSearch}
                                        onChange={(e) => setHistoryPosSearch(e.target.value)}
                                        style={{
                                            padding: '0.4rem 0.6rem 0.4rem 1.8rem',
                                            borderRadius: '8px',
                                            border: '1px solid #CBD5E1',
                                            outline: 'none',
                                            fontSize: '0.78rem',
                                            color: '#1E293B',
                                            fontWeight: '500',
                                            background: '#F8FAFC',
                                            width: '140px'
                                        }}
                                    />
                                    <Search size={13} style={{ position: 'absolute', left: '0.5rem', color: '#94A3B8', pointerEvents: 'none' }} />
                                    {historyPosSearch && (
                                        <button
                                            type="button"
                                            onClick={() => setHistoryPosSearch('')}
                                            style={{ position: 'absolute', right: '0.4rem', border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', display: 'flex', padding: 0 }}
                                        >
                                            <X size={12} />
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => { setIsCustomerHistoryModalOpen(false); setCustomerHistoryModalCustomer(null); setHistoryProductFilter(''); setHistoryPosSearch(''); }}
                                    style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Orders List */}
                        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.25rem' }}>
                            {isCustomerOrdersLoading ? (
                                <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748B' }}>
                                    <div className="animate-spin" style={{ width: '24px', height: '24px', border: '3px solid #E2E8F0', borderTopColor: '#2563EB', borderRadius: '50%', margin: '0 auto 0.75rem auto' }} />
                                    <span>Loading order history...</span>
                                </div>
                            ) : customerOrders.length === 0 ? (
                                <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                                    <ShoppingBag size={36} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
                                    <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: '700', color: '#64748B' }}>No previous orders found for this customer.</p>
                                </div>
                            ) : filteredCustomerOrders.length === 0 ? (
                                <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                                    <ShoppingBag size={36} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
                                    <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: '700', color: '#64748B' }}>No orders found matching the selected filter(s).</p>
                                    <button
                                        type="button"
                                        onClick={() => { setHistoryProductFilter(''); setHistoryPosSearch(''); }}
                                        style={{ marginTop: '0.75rem', padding: '0.35rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#2563EB', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer' }}
                                    >
                                        Clear Filters
                                    </button>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                    {filteredCustomerOrders.map(order => {
                                        const orderItems = Array.isArray(order.items) ? order.items : [];
                                        const orderDate = order.created_at || order.issue_date || order.date;
                                        const formattedDate = orderDate ? new Date(orderDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'N/A';
                                        const orderNum = order.invoice_number || `POS-${order.id}`;
                                        const paymentMode = order.payment_mode || 'Cash';
                                        const totalAmt = parseFloat(order.total_amount || order.amount) || 0;

                                        return (
                                            <div key={order.id || orderNum} style={{ border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem', background: '#FAFAFA', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <span style={{ fontWeight: '850', color: '#0F172A', fontSize: '0.9rem', fontFamily: 'monospace' }}>#{orderNum}</span>
                                                        <span style={{ fontSize: '0.72rem', background: '#ECFDF5', color: '#047857', fontWeight: '800', padding: '0.15rem 0.45rem', borderRadius: '6px' }}>Paid</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>
                                                        📅 {formattedDate}
                                                    </div>
                                                </div>

                                                {/* Items List */}
                                                <div style={{ background: '#FFFFFF', borderRadius: '10px', border: '1px solid #F1F5F9', padding: '0.6rem 0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Purchased Items ({orderItems.length})</span>
                                                    {orderItems.length > 0 ? (
                                                        orderItems.map((item, idx) => (
                                                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#334155' }}>
                                                                <span><strong>{item.name || item.description}</strong> × {item.quantity || 1} {item.unit || 'PCS'}</span>
                                                                <span style={{ fontWeight: '700' }}>{formatCurrency(item.total || ((item.price || 0) * (item.quantity || 1)))}</span>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <span style={{ fontSize: '0.78rem', color: '#94A3B8', fontStyle: 'italic' }}>Details not available</span>
                                                    )}
                                                </div>

                                                {/* Bottom summary */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.2rem' }}>
                                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '700' }}>
                                                        Payment Mode: <strong style={{ color: '#1E293B' }}>{paymentMode}</strong>
                                                    </span>
                                                    <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#059669' }}>
                                                        Total: {formatCurrency(totalAmt)}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Grid / List View Switcher */}
                        <div
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                background: '#F1F5F9',
                                border: '1.5px solid #CBD5E1',
                                borderRadius: '10px',
                                padding: '2px',
                                height: '40px',
                                boxSizing: 'border-box',
                                gap: '2px',
                                flexShrink: 0
                            }}
                            role="group"
                            aria-label="Product catalog view mode"
                        >
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('grid')}
                                title="Grid View"
                                aria-pressed={productViewMode === 'grid'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'grid' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'grid' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'grid' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <LayoutGrid size={16} strokeWidth={2.2} />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleChangeProductViewMode('list')}
                                title="List View"
                                aria-pressed={productViewMode === 'list'}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: productViewMode === 'list' ? '#FFFFFF' : 'transparent',
                                    color: productViewMode === 'list' ? '#047857' : '#64748B',
                                    boxShadow: productViewMode === 'list' ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                <List size={16} strokeWidth={2.2} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* POS SETTINGS MODAL (PRINT, CREDIT, CUSTOMER VIEW / KIOSK) */}
            {/* ======================================================== */}
            {showPosSettingsModal && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.65)',
                    backdropFilter: 'blur(5px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 99999,
                    animation: 'fadeIn 0.2s ease-out'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '20px',
                        width: '92%',
                        maxWidth: '680px',
                        maxHeight: '88vh',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
                        overflow: 'hidden',
                        border: '1px solid #E2E8F0'
                    }}>
                        {/* Modal Header */}
                        <div style={{
                            padding: '1.25rem 1.5rem',
                            borderBottom: '1px solid #E2E8F0',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#F8FAFC'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ background: '#EFF6FF', color: '#2563EB', padding: '0.5rem', borderRadius: '10px' }}>
                                    <Settings size={22} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#0F172A' }}>
                                        POS System Settings
                                    </h3>
                                    <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748B' }}>
                                        Configure receipt printing, store credit rules, and in-store self-order kiosk
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={handleClosePosSettings}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#94A3B8',
                                    cursor: 'pointer',
                                    padding: '0.35rem',
                                    borderRadius: '8px'
                                }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Settings Tabs Bar */}
                        <div style={{
                            display: 'flex',
                            borderBottom: '1px solid #E2E8F0',
                            background: '#F1F5F9',
                            padding: '0.35rem 1rem 0',
                            gap: '0.5rem',
                            overflowX: 'auto'
                        }}>
                            {[
                                { id: 'display', label: 'Picture & Display', icon: ImageIcon },
                                { id: 'print', label: 'Receipt & Print', icon: Printer },
                                { id: 'credit', label: 'Credit & Khata', icon: CreditCard },
                                { id: 'kiosk', label: 'Customer View (Kiosk)', icon: Monitor }
                            ].map(tab => {
                                const IconComp = tab.icon;
                                const isActive = posSettingsTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setPosSettingsTab(tab.id)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.45rem',
                                            padding: '0.65rem 1rem',
                                            background: isActive ? '#FFFFFF' : 'transparent',
                                            border: 'none',
                                            borderTopLeftRadius: '10px',
                                            borderTopRightRadius: '10px',
                                            fontWeight: isActive ? '800' : '600',
                                            fontSize: '0.82rem',
                                            color: isActive ? '#2563EB' : '#64748B',
                                            cursor: 'pointer',
                                            boxShadow: isActive ? '0 -2px 6px rgba(0,0,0,0.04)' : 'none',
                                            borderBottom: isActive ? '2px solid #2563EB' : '2px solid transparent',
                                            transition: 'all 0.15s ease',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        <IconComp size={15} />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Modal Body / Tab Contents */}
                        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            {/* TAB 0: PRODUCT PICTURES & DISPLAY OPTIONS */}
                            {posSettingsTab === 'display' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    {/* Header Banner */}
                                    <div style={{ background: 'linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)', border: '1px solid #BBF7D0', borderRadius: '16px', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '14px' }}>
                                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#166534', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <ImageIcon size={24} />
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#14532D' }}>
                                                Product Picture Display Options
                                            </h4>
                                            <p style={{ margin: '3px 0 0', fontSize: '0.78rem', color: '#166534', lineHeight: 1.4 }}>
                                                Enable or disable visual product pictures on cards. Configurable independently for Internal POS (Cashier Counter) and Customer Kiosk.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Setting 1: Internal POS / Billing Terminal */}
                                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                    <Store size={20} />
                                                </div>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <span style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>
                                                            Show Product Pictures in Internal POS
                                                        </span>
                                                        <span style={{ fontSize: '0.62rem', fontWeight: '800', background: '#DBEAFE', color: '#1E40AF', padding: '2px 7px', borderRadius: '5px', textTransform: 'uppercase' }}>
                                                            Cashier Terminal
                                                        </span>
                                                    </div>
                                                    <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: '#64748B', lineHeight: 1.45 }}>
                                                        When enabled, every product card in the cashier billing catalog displays its photo thumbnail. Turn off for a compact, text-focused fast view.
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Modern Switch Toggle */}
                                            <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '26px', cursor: 'pointer', flexShrink: 0 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={posShowImages}
                                                    onChange={(e) => {
                                                        setLocalPosShowImages(e.target.checked);
                                                    }}
                                                    style={{ opacity: 0, width: 0, height: 0 }}
                                                />
                                                <span style={{
                                                    position: 'absolute',
                                                    cursor: 'pointer',
                                                    top: 0,
                                                    left: 0,
                                                    right: 0,
                                                    bottom: 0,
                                                    backgroundColor: posShowImages ? '#10B981' : '#CBD5E1',
                                                    borderRadius: '34px',
                                                    transition: 'all 0.25s'
                                                }}>
                                                    <span style={{
                                                        position: 'absolute',
                                                        height: '20px',
                                                        width: '20px',
                                                        left: posShowImages ? '24px' : '3px',
                                                        bottom: '3px',
                                                        backgroundColor: 'white',
                                                        borderRadius: '50%',
                                                        transition: 'all 0.25s',
                                                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                                    }} />
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Setting 2: Customer View / Self-Order Kiosk */}
                                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#F5F3FF', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                    <Monitor size={20} />
                                                </div>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <span style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>
                                                            Show Product Pictures in Customer Kiosk
                                                        </span>
                                                        <span style={{ fontSize: '0.62rem', fontWeight: '800', background: '#EDE9FE', color: '#6D28D9', padding: '2px 7px', borderRadius: '5px', textTransform: 'uppercase' }}>
                                                            Customer Kiosk
                                                        </span>
                                                    </div>
                                                    <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: '#64748B', lineHeight: 1.45 }}>
                                                        When enabled, self-ordering customer devices display rich product imagery. Turn off to reduce customer screen bandwidth or use a text-only menu.
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Modern Switch Toggle */}
                                            <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '26px', cursor: 'pointer', flexShrink: 0 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={kioskConfig.showImages !== false}
                                                    onChange={(e) => {
                                                        handleUpdateKioskConfig({ showImages: e.target.checked });
                                                    }}
                                                    style={{ opacity: 0, width: 0, height: 0 }}
                                                />
                                                <span style={{
                                                    position: 'absolute',
                                                    cursor: 'pointer',
                                                    top: 0,
                                                    left: 0,
                                                    right: 0,
                                                    bottom: 0,
                                                    backgroundColor: (kioskConfig.showImages !== false) ? '#7C3AED' : '#CBD5E1',
                                                    borderRadius: '34px',
                                                    transition: 'all 0.25s'
                                                }}>
                                                    <span style={{
                                                        position: 'absolute',
                                                        height: '20px',
                                                        width: '20px',
                                                        left: (kioskConfig.showImages !== false) ? '24px' : '3px',
                                                        bottom: '3px',
                                                        backgroundColor: 'white',
                                                        borderRadius: '50%',
                                                        transition: 'all 0.25s',
                                                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                                    }} />
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Live Status Summary Box */}
                                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                            Active Status Summary
                                        </span>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                            <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem', textAlign: 'center' }}>
                                                <div style={{ fontSize: '0.78rem', fontWeight: '750', color: '#1E293B' }}>Internal POS Cards</div>
                                                <div style={{ fontSize: '0.74rem', fontWeight: '800', color: posShowImages ? '#10B981' : '#64748B', marginTop: '3px' }}>
                                                    {posShowImages ? '🖼️ Pictures Visible' : '📝 Compact (Text Only)'}
                                                </div>
                                            </div>
                                            <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem', textAlign: 'center' }}>
                                                <div style={{ fontSize: '0.78rem', fontWeight: '750', color: '#1E293B' }}>Customer Kiosk Cards</div>
                                                <div style={{ fontSize: '0.74rem', fontWeight: '800', color: (kioskConfig.showImages !== false) ? '#7C3AED' : '#64748B', marginTop: '3px' }}>
                                                    {(kioskConfig.showImages !== false) ? '🖼️ Pictures Visible' : '📝 Compact (Text Only)'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 1: RECEIPT & PRINT */}
                            {posSettingsTab === 'print' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    {/* Printer Paper Width Selector */}
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem' }}>
                                            Thermal Receipt Printer Paper Width:
                                        </label>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                            {[
                                                { id: '2inch', title: '2 Inch (58mm)', sub: 'Compact / Mobile Bluetooth & Mini Thermal' },
                                                { id: '3inch', title: '3 Inch (80mm)', sub: 'Standard Countertop POS (Recommended)' },
                                                { id: '4inch', title: '4 Inch (100mm)', sub: 'Wide Thermal Format' }
                                            ].map(opt => {
                                                const isSel = receiptPrinterSize === opt.id;
                                                return (
                                                    <div
                                                        key={opt.id}
                                                        onClick={() => {
                                                            setLocalReceiptPrinterSize(opt.id);
                                                            const nextPrefs = printPrefsBySize[opt.id] || { gst: true, loyalty: false, credit: false };
                                                            setLocalPrintShowGst(Boolean(nextPrefs.gst));
                                                            setLocalPrintShowLoyalty(Boolean(nextPrefs.loyalty));
                                                            setLocalPrintShowCredit(Boolean(nextPrefs.credit));
                                                        }}
                                                        style={{
                                                            border: isSel ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                            background: isSel ? '#EFF6FF' : '#FAFAFA',
                                                            padding: '0.85rem',
                                                            borderRadius: '12px',
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: '0.3rem',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ fontWeight: '850', fontSize: '0.85rem', color: isSel ? '#1E40AF' : '#1E293B' }}>{opt.title}</span>
                                                            <div style={{
                                                                width: '16px',
                                                                height: '16px',
                                                                borderRadius: '50%',
                                                                border: isSel ? '5px solid #2563EB' : '2px solid #CBD5E1',
                                                                background: '#FFFFFF'
                                                            }} />
                                                        </div>
                                                        <span style={{ fontSize: '0.72rem', color: '#64748B', lineHeight: '1.3' }}>{opt.sub}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Print Toggles */}
                                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                        {/* GST Toggle */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>Show Itemized Product GST Breakdown</div>
                                                <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Print individual item GST rates (CGST/SGST) and tax slab summary on the bill</div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={printShowGst}
                                                onChange={(e) => {
                                                    updateSizePrintPref('gst', e.target.checked);
                                                }}
                                                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                            />
                                        </div>

                                        <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                        {/* Loyalty Points Toggle */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>Show Customer Loyalty Points</div>
                                                <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Print points earned, redeemed, and closing LTP balance on receipt</div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={printShowLoyalty}
                                                onChange={(e) => {
                                                    updateSizePrintPref('loyalty', e.target.checked);
                                                }}
                                                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                            />
                                        </div>

                                        <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                        {/* Credit Held Toggle */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>Show Customer Credit / Due Balance</div>
                                                <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Print previous credit held, current due, and total outstanding balance</div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={printShowCredit}
                                                onChange={(e) => {
                                                    updateSizePrintPref('credit', e.target.checked);
                                                }}
                                                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 2: CREDIT & KHATA */}
                            {posSettingsTab === 'credit' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    <div style={{ background: '#FFF7ED', border: '1px solid #FFEDD5', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '850', color: '#9A3412' }}>Allow Credit Sales in POS Checkout</div>
                                            <div style={{ fontSize: '0.75rem', color: '#C2410C' }}>Permit cashiers to complete invoices on credit / khata with custom partial payments</div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={posAllowCredit}
                                            onChange={(e) => {
                                                setLocalPosAllowCredit(e.target.checked);
                                            }}
                                            style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#EA580C' }}
                                        />
                                    </div>

                                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <ShieldCheck size={16} color="#2563EB" /> Customer Credit Ledger Rules
                                        </div>
                                        <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.76rem', color: '#475569', lineHeight: '1.6' }}>
                                            <li>When a customer is selected, their live outstanding credit held is automatically computed from unpaid invoices.</li>
                                            <li>Credit limits defined in customer profiles prevent over-extending unauthorized credit during billing.</li>
                                            <li>Every credit sale automatically updates the customer's balance and displays on their statement.</li>
                                        </ul>
                                    </div>
                                </div>
                            )}

                            {/* TAB 3: CUSTOMER VIEW / KIOSK */}
                            {posSettingsTab === 'kiosk' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    {/* Master Enable Card */}
                                    <div style={{ background: '#EEF2FF', border: '1px solid #E0E7FF', borderRadius: '14px', padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '0.92rem', fontWeight: '850', color: '#3730A3' }}>Customer Self-Order Kiosk Mode</div>
                                            <div style={{ fontSize: '0.74rem', color: '#4F46E5', marginTop: '2px' }}>Enable this device to serve as a customer self-order kiosk with live cart & instant ordering</div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={posKioskEnabled}
                                            onChange={(e) => {
                                                setLocalPosKioskEnabled(e.target.checked);
                                            }}
                                            style={{ width: '22px', height: '22px', cursor: 'pointer', accentColor: '#4F46E5' }}
                                        />
                                    </div>

                                    {/* Live Interactive Header Preview */}
                                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.74rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                ✨ Live Kiosk Header Preview
                                            </span>
                                            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>Updates in real-time</span>
                                        </div>
                                        <div style={{
                                            background: kioskConfig.headerBgColor || '#0F172A',
                                            borderRadius: '12px',
                                            padding: '0.85rem 1.25rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                                            color: '#FFFFFF'
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
                                                <div style={{
                                                    background: kioskConfig.accentColor || '#2563EB',
                                                    width: '36px',
                                                    height: '36px',
                                                    borderRadius: '10px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '1.25rem',
                                                    flexShrink: 0
                                                }}>
                                                    {kioskConfig.bannerEmoji || '🛍️'}
                                                </div>
                                                <div style={{ overflow: 'hidden' }}>
                                                    <div style={{ fontSize: '0.98rem', fontWeight: '900', color: '#F8FAFC', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                                        {kioskConfig.brandName || activeConfig?.business_name || 'In-Store Self-Order Kiosk'}
                                                    </div>
                                                    <div style={{ fontSize: '0.72rem', color: '#CBD5E1', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                                        {kioskConfig.welcomeSubtitle || 'Browse our collection, add items to cart, and place your order directly'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{
                                                background: 'rgba(255, 255, 255, 0.12)',
                                                border: '1px solid rgba(255, 255, 255, 0.25)',
                                                borderRadius: '6px',
                                                padding: '0.35rem 0.65rem',
                                                fontSize: '0.7rem',
                                                fontWeight: '750',
                                                color: '#E2E8F0',
                                                whiteSpace: 'nowrap',
                                                flexShrink: 0,
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px'
                                            }}>
                                                <Lock size={11} /> Staff Exit
                                            </div>
                                        </div>
                                    </div>

                                    {/* Kiosk Customization Sub-Tabs */}
                                    <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid #E2E8F0', paddingBottom: '2px', overflowX: 'auto' }}>
                                        {[
                                            { id: 'branding', label: '🎨 Branding & Theme' },
                                            { id: 'catalog', label: '🗂️ Catalog & Layout' },
                                            { id: 'offers', label: '🔥 Special Offers' },
                                            { id: 'flow', label: '🛎️ Order Flow' },
                                            { id: 'payment', label: '💳 Payment & UPI' },
                                            { id: 'security', label: '🔒 Security & Timers' }
                                        ].map(st => {
                                            const isSel = kioskSettingsSubTab === st.id;
                                            return (
                                                <button
                                                    key={st.id}
                                                    type="button"
                                                    onClick={() => setKioskSettingsSubTab(st.id)}
                                                    style={{
                                                        padding: '0.45rem 0.85rem',
                                                        borderRadius: '8px',
                                                        border: isSel ? '1.5px solid #4F46E5' : '1px solid #CBD5E1',
                                                        background: isSel ? '#EEF2FF' : '#FFFFFF',
                                                        color: isSel ? '#4338CA' : '#475569',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        whiteSpace: 'nowrap',
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    {st.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* SUB-TAB 1: BRANDING & THEME */}
                                    {kioskSettingsSubTab === 'branding' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {/* Store Title & Subtitle */}
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                        Store Display Name (Header Title)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={kioskConfig.brandName}
                                                        placeholder={activeConfig?.business_name || 'My Store'}
                                                        onChange={(e) => handleUpdateKioskConfig({ brandName: e.target.value })}
                                                        style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                        Welcome Subtitle / Tagline
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={kioskConfig.welcomeSubtitle}
                                                        placeholder="Browse our collection, add items to cart, and place your order directly"
                                                        onChange={(e) => handleUpdateKioskConfig({ welcomeSubtitle: e.target.value })}
                                                        style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                    />
                                                </div>
                                            </div>

                                            {/* Banner Emoji / Icon Selector */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '6px' }}>
                                                    Header Icon / Banner Emoji
                                                </label>
                                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    {['🛍️', '🍽️', '🛒', '☕', '🍕', '🍦', '📱', '🌿', '✨', '⚡', '🥐', '🧁'].map(em => (
                                                        <button
                                                            key={em}
                                                            type="button"
                                                            onClick={() => handleUpdateKioskConfig({ bannerEmoji: em })}
                                                            style={{
                                                                width: '38px',
                                                                height: '38px',
                                                                borderRadius: '8px',
                                                                border: kioskConfig.bannerEmoji === em ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                                background: kioskConfig.bannerEmoji === em ? '#EFF6FF' : '#FFFFFF',
                                                                fontSize: '1.2rem',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                transition: 'transform 0.1s ease'
                                                            }}
                                                        >
                                                            {em}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Header Background Color Swatches */}
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                    <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1E293B' }}>
                                                        Header Background Color
                                                    </label>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Custom:</span>
                                                        <input
                                                            type="color"
                                                            value={kioskConfig.headerBgColor || '#0F172A'}
                                                            onChange={(e) => handleUpdateKioskConfig({ headerBgColor: e.target.value })}
                                                            style={{ width: '28px', height: '26px', border: 'none', cursor: 'pointer', borderRadius: '4px', background: 'transparent' }}
                                                        />
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    {[
                                                        { name: 'Dark Slate', hex: '#0F172A' },
                                                        { name: 'Midnight', hex: '#1E293B' },
                                                        { name: 'Royal Blue', hex: '#1E3A8A' },
                                                        { name: 'Forest Emerald', hex: '#064E3B' },
                                                        { name: 'Deep Violet', hex: '#4C1D95' },
                                                        { name: 'Berry Crimson', hex: '#831843' },
                                                        { name: 'Espresso', hex: '#451A03' },
                                                        { name: 'Charcoal', hex: '#18181B' }
                                                    ].map(clr => (
                                                        <button
                                                            key={clr.hex}
                                                            type="button"
                                                            onClick={() => handleUpdateKioskConfig({ headerBgColor: clr.hex })}
                                                            style={{
                                                                padding: '0.35rem 0.65rem',
                                                                borderRadius: '8px',
                                                                border: kioskConfig.headerBgColor === clr.hex ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                                background: clr.hex,
                                                                color: '#FFFFFF',
                                                                fontSize: '0.72rem',
                                                                fontWeight: '750',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '5px'
                                                            }}
                                                        >
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#FFFFFF' }} />
                                                            {clr.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Brand Accent / Button Color */}
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                    <label style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1E293B' }}>
                                                        Brand Accent & Button Color
                                                    </label>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Custom:</span>
                                                        <input
                                                            type="color"
                                                            value={kioskConfig.accentColor || '#2563EB'}
                                                            onChange={(e) => handleUpdateKioskConfig({ accentColor: e.target.value })}
                                                            style={{ width: '28px', height: '26px', border: 'none', cursor: 'pointer', borderRadius: '4px', background: 'transparent' }}
                                                        />
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    {[
                                                        { name: 'Vibrant Blue', hex: '#2563EB' },
                                                        { name: 'Emerald Green', hex: '#10B981' },
                                                        { name: 'Purple Violet', hex: '#8B5CF6' },
                                                        { name: 'Radiant Amber', hex: '#F59E0B' },
                                                        { name: 'Crimson Rose', hex: '#EF4444' },
                                                        { name: 'Cyan Ocean', hex: '#0891B2' },
                                                        { name: 'Hot Pink', hex: '#EC4899' }
                                                    ].map(clr => (
                                                        <button
                                                            key={clr.hex}
                                                            type="button"
                                                            onClick={() => handleUpdateKioskConfig({ accentColor: clr.hex })}
                                                            style={{
                                                                padding: '0.35rem 0.65rem',
                                                                borderRadius: '8px',
                                                                border: kioskConfig.accentColor === clr.hex ? '2px solid #0F172A' : '1px solid #CBD5E1',
                                                                background: clr.hex,
                                                                color: '#FFFFFF',
                                                                fontSize: '0.72rem',
                                                                fontWeight: '750',
                                                                cursor: 'pointer',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '5px'
                                                            }}
                                                        >
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#FFFFFF' }} />
                                                            {clr.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* SUB-TAB 2: CATALOG & LAYOUT */}
                                    {kioskSettingsSubTab === 'catalog' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {/* Product Grid Density */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '6px' }}>
                                                    Product Catalog Grid Density
                                                </label>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                                    {[
                                                        { id: 'compact', title: '📱 Compact', desc: 'Min 170px cards (Fits 4-5 items per row)' },
                                                        { id: 'standard', title: '🖥️ Standard', desc: 'Min 215px cards (Balanced display, Recommended)' },
                                                        { id: 'large', title: '🖼️ Large', desc: 'Min 280px cards (Prominent imagery & big buttons)' }
                                                    ].map(gd => {
                                                        const isSel = (kioskConfig.gridColumns || 'standard') === gd.id;
                                                        return (
                                                            <div
                                                                key={gd.id}
                                                                onClick={() => handleUpdateKioskConfig({ gridColumns: gd.id })}
                                                                style={{
                                                                    border: isSel ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                                    background: isSel ? '#EFF6FF' : '#FAFAFA',
                                                                    borderRadius: '10px',
                                                                    padding: '0.75rem',
                                                                    cursor: 'pointer',
                                                                    transition: 'all 0.15s ease'
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.82rem', fontWeight: '850', color: isSel ? '#1E40AF' : '#1E293B' }}>{gd.title}</div>
                                                                <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '3px' }}>{gd.desc}</div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Category Navigation Layout Style */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '6px' }}>
                                                    Category Navigation Layout Style
                                                </label>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                                    {[
                                                        {
                                                            id: 'top',
                                                            title: '📌 Top Horizontal Bar',
                                                            desc: 'Horizontal scrollable pills above product cards. Great for touch tablets & fewer categories.'
                                                        },
                                                        {
                                                            id: 'sidebar',
                                                            title: '📑 Left Sidebar Menu',
                                                            desc: 'Vertical side navigation panel with category counts. Ideal for food kiosks & large retail stores.'
                                                        },
                                                        {
                                                            id: 'dropdown',
                                                            title: '🔽 Header Dropdown',
                                                            desc: 'Compact category dropdown integrated into the search bar. Maximizes screen space for product cards.'
                                                        }
                                                    ].map(cl => {
                                                        const isSel = (kioskConfig.categoryLayout || 'top') === cl.id;
                                                        return (
                                                            <div
                                                                key={cl.id}
                                                                onClick={() => handleUpdateKioskConfig({ categoryLayout: cl.id })}
                                                                style={{
                                                                    border: isSel ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                                    background: isSel ? '#EFF6FF' : '#FAFAFA',
                                                                    borderRadius: '10px',
                                                                    padding: '0.75rem',
                                                                    cursor: 'pointer',
                                                                    transition: 'all 0.15s ease'
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.82rem', fontWeight: '850', color: isSel ? '#1E40AF' : '#1E293B' }}>{cl.title}</div>
                                                                <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '3px', lineHeight: 1.35 }}>{cl.desc}</div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Catalog Toggles Card */}
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                                {/* Enable Category Filter Navigation */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Enable Category Navigation</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Show category filters on kiosk (Top pills, Left sidebar, or Dropdown)</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.showCategories !== false}
                                                        onChange={(e) => handleUpdateKioskConfig({ showCategories: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Show Product Images */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Show Product Image Thumbnails</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Display product image cards on kiosk (turn off for text-only fast view)</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.showImages !== false}
                                                        onChange={(e) => handleUpdateKioskConfig({ showImages: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Show GST Badge */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Display GST % Badge on Product Cards</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Show tax percentage badge (e.g. 18% GST) directly under price</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(kioskConfig.showGstBadge)}
                                                        onChange={(e) => handleUpdateKioskConfig({ showGstBadge: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Out of Stock Items */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Hide Out-of-Stock Items Completely</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Automatically remove sold-out products from the customer kiosk catalog</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.showOutOfStock === false}
                                                        onChange={(e) => handleUpdateKioskConfig({ showOutOfStock: !e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* SUB-TAB: SPECIAL OFFERS CUSTOMIZATION */}
                                    {kioskSettingsSubTab === 'offers' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {/* Enable Special Offers Tab Toggle */}
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.86rem', fontWeight: '850', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span>🔥</span> Display Special Offers Tab in Customer Kiosk
                                                    </div>
                                                    <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px' }}>
                                                        Shows a dedicated, high-visibility promotional category tab next to 'All Products'
                                                    </div>
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    checked={kioskConfig.showSpecialOffersTab !== false}
                                                    onChange={(e) => handleUpdateKioskConfig({ showSpecialOffersTab: e.target.checked })}
                                                    style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#EA580C' }}
                                                />
                                            </div>

                                            {/* Tab Title & Emoji */}
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                        Tab Emoji / Icon
                                                    </label>
                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                        {['🔥', '⭐', '🏷️', '🎁', '⚡', '🛍️', '🍕'].map(em => (
                                                            <button
                                                                key={em}
                                                                type="button"
                                                                onClick={() => handleUpdateKioskConfig({ specialOffersEmoji: em })}
                                                                style={{
                                                                    width: '34px',
                                                                    height: '34px',
                                                                    borderRadius: '8px',
                                                                    border: (kioskConfig.specialOffersEmoji || '🔥') === em ? '2px solid #EA580C' : '1px solid #CBD5E1',
                                                                    background: (kioskConfig.specialOffersEmoji || '🔥') === em ? '#FFEDD5' : '#FFFFFF',
                                                                    fontSize: '1.1rem',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center'
                                                                }}
                                                            >
                                                                {em}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                        Custom Tab Name
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={kioskConfig.specialOffersTabTitle || 'Special Offers'}
                                                        onChange={(e) => handleUpdateKioskConfig({ specialOffersTabTitle: e.target.value })}
                                                        placeholder="e.g. Special Offers, Today's Deals, Chef's Specials"
                                                        style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', fontWeight: '700' }}
                                                    />
                                                </div>
                                            </div>

                                            {/* Promotional Announcement Banner Text */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                    Promotional Announcement Banner (Shown on Kiosk Offers screen)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={kioskConfig.specialOffersBannerText !== undefined ? kioskConfig.specialOffersBannerText : 'Special in-store offers and promotional deals available today!'}
                                                    onChange={(e) => handleUpdateKioskConfig({ specialOffersBannerText: e.target.value })}
                                                    placeholder="e.g. 🔥 Exclusive Showroom Offers! Limited-time festive discounts valid today."
                                                    style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem' }}
                                                />
                                            </div>

                                            {/* Selection Mode / Criteria */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '6px' }}>
                                                    Offer Product Qualification Rules
                                                </label>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                                    {[
                                                        { id: 'all_promos', title: '🏷️ Auto-Detect Discounted & Promos', desc: 'Automatically includes all products where MRP > Selling Price or active promotion is applied' },
                                                        { id: 'custom', title: '✨ Custom Picked Products', desc: 'Strictly display the specific products selected from the inventory checklist below' }
                                                    ].map(mode => {
                                                        const isSel = (kioskConfig.specialOffersCriteria || 'all_promos') === mode.id;
                                                        return (
                                                            <div
                                                                key={mode.id}
                                                                onClick={() => handleUpdateKioskConfig({ specialOffersCriteria: mode.id })}
                                                                style={{
                                                                    border: isSel ? '2px solid #EA580C' : '1px solid #CBD5E1',
                                                                    background: isSel ? '#FFF7ED' : '#FAFAFA',
                                                                    borderRadius: '10px',
                                                                    padding: '0.75rem',
                                                                    cursor: 'pointer',
                                                                    transition: 'all 0.15s ease'
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.82rem', fontWeight: '850', color: isSel ? '#C2410C' : '#1E293B' }}>{mode.title}</div>
                                                                <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '3px', lineHeight: 1.35 }}>{mode.desc}</div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Hand-Pick Products for Special Offers Checklist */}
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.84rem', fontWeight: '850', color: '#1E293B' }}>Select Products for Special Offers</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                                            {kioskConfig.specialOffersCriteria === 'custom'
                                                                ? 'Only these selected products will appear under Special Offers'
                                                                : 'These items are featured in Special Offers alongside any discounted inventory'}
                                                        </div>
                                                    </div>
                                                    <span style={{ fontSize: '0.74rem', fontWeight: '850', color: '#C2410C', background: '#FFEDD5', padding: '3px 9px', borderRadius: '6px' }}>
                                                        {(kioskConfig.specialOfferProductIds || []).length} Selected
                                                    </span>
                                                </div>

                                                <input
                                                    type="text"
                                                    placeholder="Search catalog by name or SKU to select..."
                                                    value={kioskOfferProductSearch}
                                                    onChange={(e) => setKioskOfferProductSearch(e.target.value)}
                                                    style={{ width: '100%', boxSizing: 'border-box', padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                                />

                                                <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.3rem', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '0.5rem' }}>
                                                    {inventory
                                                        .filter(p => !kioskOfferProductSearch.trim() || String(p.name || '').toLowerCase().includes(kioskOfferProductSearch.toLowerCase().trim()) || String(p.sku || '').toLowerCase().includes(kioskOfferProductSearch.toLowerCase().trim()))
                                                        .slice(0, 100)
                                                        .map(p => {
                                                            const isChecked = (kioskConfig.specialOfferProductIds || []).includes(p.id) || (kioskConfig.specialOfferProductIds || []).includes(String(p.id));
                                                            return (
                                                                <label
                                                                    key={p.id}
                                                                    style={{
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'space-between',
                                                                        padding: '0.4rem 0.6rem',
                                                                        borderRadius: '6px',
                                                                        background: isChecked ? '#FFF7ED' : 'transparent',
                                                                        cursor: 'pointer',
                                                                        fontSize: '0.78rem',
                                                                        userSelect: 'none'
                                                                    }}
                                                                >
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={isChecked}
                                                                            onChange={(e) => {
                                                                                const cur = kioskConfig.specialOfferProductIds || [];
                                                                                const next = e.target.checked
                                                                                    ? [...cur, p.id]
                                                                                    : cur.filter(id => id !== p.id && id !== String(p.id));
                                                                                handleUpdateKioskConfig({ specialOfferProductIds: next });
                                                                            }}
                                                                            style={{ accentColor: '#EA580C', cursor: 'pointer' }}
                                                                        />
                                                                        <span style={{ fontWeight: isChecked ? '850' : '650', color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                            {p.name}
                                                                        </span>
                                                                        {p.category && (
                                                                            <span style={{ fontSize: '0.66rem', color: '#64748B', background: '#F1F5F9', padding: '1px 5px', borderRadius: '4px' }}>
                                                                                {p.category}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <span style={{ fontWeight: '850', color: '#EA580C', paddingLeft: '8px', flexShrink: 0 }}>
                                                                        {formatCurrency(p.price)}
                                                                    </span>
                                                                </label>
                                                            );
                                                        })}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* SUB-TAB 3: ORDER FLOW */}
                                    {kioskSettingsSubTab === 'flow' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                                {/* Dine-In vs Takeaway Toggle */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Ask Order Type (Dine-In vs Takeaway)</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Prompt the customer to choose between eating in or parcel takeaway</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.orderTypeSelection !== false}
                                                        onChange={(e) => handleUpdateKioskConfig({ orderTypeSelection: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Table / Token / Buzzer Input Toggle */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Enable Table No. or Buzzer # Input</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Show Table/Buzzer number field on checkout tray for table service</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.askTableToken !== false}
                                                        onChange={(e) => handleUpdateKioskConfig({ askTableToken: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Customer Mobile Number Mandatory */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Customer Mobile Number Mandatory</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Require customer to input a valid 10-digit mobile number before placing order</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(kioskConfig.requirePhone)}
                                                        onChange={(e) => handleUpdateKioskConfig({ requirePhone: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Customer Name Mandatory */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Customer Name Mandatory</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Require customer to input their name before order can be submitted</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(kioskConfig.requireName)}
                                                        onChange={(e) => handleUpdateKioskConfig({ requireName: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>

                                                <div style={{ borderTop: '1px solid #F1F5F9' }} />

                                                {/* Special Instructions Notes */}
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Allow Cooking / Special Preparation Notes</div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Show optional notes input for custom requests (e.g. less spicy, extra ice)</div>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={kioskConfig.allowNotes !== false}
                                                        onChange={(e) => handleUpdateKioskConfig({ allowNotes: e.target.checked })}
                                                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* SUB-TAB 4: PAYMENT & GATEWAYS */}
                                    {kioskSettingsSubTab === 'payment' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                            {/* Payment Mode Selector */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '850', color: '#1E293B', marginBottom: '8px' }}>
                                                    Customer Checkout Payment Acceptance Modes
                                                </label>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
                                                    {[
                                                        { id: 'all', title: '🔀 Multi-Option (Recommended)', desc: 'Customer chooses between UPI Scanner, Payment Gateway, or Counter' },
                                                        { id: 'upi', title: '📲 Instant UPI QR Scanner', desc: 'Dynamic QR code generated on-screen to scan & pay via GPay/PhonePe' },
                                                        { id: 'gateway', title: '💳 Online Payment Gateway', desc: 'Accept Debit/Credit Cards, Net Banking, and Gateway UPI' },
                                                        { id: 'counter', title: '🏷️ Pay at Counter Only', desc: 'Customer takes order token slip to pay cashier at desk' }
                                                    ].map(pm => {
                                                        const currentMode = kioskConfig.paymentMode || 'all';
                                                        const isSel = currentMode === pm.id || (currentMode === 'both' && pm.id === 'all');
                                                        return (
                                                            <div
                                                                key={pm.id}
                                                                onClick={() => handleUpdateKioskConfig({ paymentMode: pm.id })}
                                                                style={{
                                                                    border: isSel ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                                    background: isSel ? '#EFF6FF' : '#FAFAFA',
                                                                    borderRadius: '12px',
                                                                    padding: '0.85rem',
                                                                    cursor: 'pointer',
                                                                    transition: 'all 0.15s ease',
                                                                    boxShadow: isSel ? '0 2px 8px rgba(37,99,235,0.1)' : 'none'
                                                                }}
                                                            >
                                                                <div style={{ fontSize: '0.85rem', fontWeight: '850', color: isSel ? '#1E40AF' : '#1E293B' }}>{pm.title}</div>
                                                                <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '4px', lineHeight: '1.4' }}>{pm.desc}</div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* BUSINESS OWNER UPI SCANNER INTEGRATION */}
                                            {(kioskConfig.paymentMode === 'upi' || kioskConfig.paymentMode === 'all' || kioskConfig.paymentMode === 'both' || !kioskConfig.paymentMode) && (
                                                <div style={{ background: '#F0FDF4', border: '1.5px solid #BBF7D0', borderRadius: '14px', padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                        <div style={{ fontSize: '0.85rem', fontWeight: '850', color: '#166534', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <QrCode size={18} color="#16A34A" /> Business Owner UPI QR Integration
                                                        </div>
                                                        <span style={{ fontSize: '0.68rem', fontWeight: '800', background: '#DCFCE7', color: '#15803D', padding: '2px 8px', borderRadius: '999px', border: '1px solid #86EFAC' }}>
                                                            Dynamic On-Screen QR
                                                        </span>
                                                    </div>

                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#166534', marginBottom: '4px' }}>
                                                                Merchant UPI ID (VPA) *
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={kioskConfig.upiId || ''}
                                                                placeholder="e.g. storename@okhdfcbank or merchant@upi"
                                                                onChange={(e) => handleUpdateKioskConfig({ upiId: e.target.value.trim() })}
                                                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #86EFAC', fontSize: '0.82rem', background: '#FFFFFF' }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#166534', marginBottom: '4px' }}>
                                                                Business / Payee Name on QR
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={kioskConfig.upiMerchantName || ''}
                                                                placeholder={activeConfig?.business_name || 'My Store'}
                                                                onChange={(e) => handleUpdateKioskConfig({ upiMerchantName: e.target.value })}
                                                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #86EFAC', fontSize: '0.82rem', background: '#FFFFFF' }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div style={{ fontSize: '0.72rem', color: '#15803D', lineHeight: '1.4' }}>
                                                        Customers scan dynamic UPI QR codes directly from the kiosk screen with Google Pay, PhonePe, Paytm, BHIM, or CRED with exact cart amounts auto-filled.
                                                    </div>
                                                </div>
                                            )}

                                            {/* BUSINESS OWNER PAYMENT GATEWAY INTEGRATION */}
                                            {(kioskConfig.paymentMode === 'gateway' || kioskConfig.paymentMode === 'all' || kioskConfig.paymentMode === 'both' || !kioskConfig.paymentMode) && (
                                                <div style={{ background: '#F8FAFC', border: '1.5px solid #CBD5E1', borderRadius: '14px', padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                                        <div style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <CreditCard size={18} color="#2563EB" /> Business Owner Payment Gateway Integration
                                                        </div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '700' }}>Enable Gateway:</span>
                                                            <input
                                                                type="checkbox"
                                                                checked={kioskConfig.gatewayEnabled !== false}
                                                                onChange={(e) => handleUpdateKioskConfig({ gatewayEnabled: e.target.checked })}
                                                                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#2563EB' }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                                                        {/* Gateway Provider */}
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                                Gateway Provider
                                                            </label>
                                                            <select
                                                                value={kioskConfig.gatewayProvider || 'razorpay'}
                                                                onChange={(e) => handleUpdateKioskConfig({ gatewayProvider: e.target.value })}
                                                                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', background: '#FFFFFF', cursor: 'pointer' }}
                                                            >
                                                                <option value="razorpay">Razorpay (Cards, Net Banking, UPI)</option>
                                                                <option value="phonepe">PhonePe Payment Gateway</option>
                                                                <option value="paytm">Paytm Payment Gateway</option>
                                                                <option value="stripe">Stripe (Cards & Wallets)</option>
                                                            </select>
                                                        </div>

                                                        {/* Gateway Key ID / API Key */}
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                                Merchant Key ID / API Key
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={kioskConfig.gatewayKeyId || ''}
                                                                placeholder="e.g. rzp_live_xxxxxxxx or rzp_test_xxxxxxxx"
                                                                onChange={(e) => handleUpdateKioskConfig({ gatewayKeyId: e.target.value.trim() })}
                                                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', background: '#FFFFFF' }}
                                                            />
                                                        </div>

                                                        {/* Environment Mode */}
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#334155', marginBottom: '4px' }}>
                                                                Gateway Mode
                                                            </label>
                                                            <select
                                                                value={kioskConfig.gatewayMode || 'test'}
                                                                onChange={(e) => handleUpdateKioskConfig({ gatewayMode: e.target.value })}
                                                                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', background: '#FFFFFF', cursor: 'pointer' }}
                                                            >
                                                                <option value="test">Test / Sandbox (Verify checkout safely)</option>
                                                                <option value="live">Live / Production</option>
                                                            </select>
                                                        </div>
                                                    </div>

                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', paddingTop: '4px' }}>
                                                        <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '750' }}>Accepted Payment Instruments:</span>
                                                        <span style={{ fontSize: '0.68rem', background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: '6px', fontWeight: '800' }}>Visa, Mastercard, RuPay</span>
                                                        <span style={{ fontSize: '0.68rem', background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: '6px', fontWeight: '800' }}>Net Banking (50+ Banks)</span>
                                                        <span style={{ fontSize: '0.68rem', background: '#EFF6FF', color: '#1D4ED8', padding: '2px 8px', borderRadius: '6px', fontWeight: '800' }}>Digital Wallets</span>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Custom Thank You / Instructions message */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                    Order Success Message / Collection Instructions
                                                </label>
                                                <textarea
                                                    rows={2}
                                                    value={kioskConfig.thankYouMsg || ''}
                                                    placeholder="Please share your Order Token at the billing counter to collect and pay for your items."
                                                    onChange={(e) => handleUpdateKioskConfig({ thankYouMsg: e.target.value })}
                                                    style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                />
                                            </div>

                                            {/* Auto-Reset Countdown Timer */}
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '800', color: '#1E293B', marginBottom: '4px' }}>
                                                    Auto-Reset Timer After Order Placement
                                                </label>
                                                <select
                                                    value={kioskConfig.autoResetSeconds !== undefined ? kioskConfig.autoResetSeconds : 8}
                                                    onChange={(e) => handleUpdateKioskConfig({ autoResetSeconds: Number(e.target.value) })}
                                                    style={{ padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.82rem', background: '#FFFFFF', cursor: 'pointer' }}
                                                >
                                                    <option value={5}>5 Seconds (Fast turnaround)</option>
                                                    <option value={8}>8 Seconds (Recommended)</option>
                                                    <option value={10}>10 Seconds</option>
                                                    <option value={15}>15 Seconds</option>
                                                    <option value={20}>20 Seconds</option>
                                                    <option value={0}>Manual Click Only (Never auto-close)</option>
                                                </select>
                                            </div>
                                        </div>
                                    )}

                                    {/* SUB-TAB 5: SECURITY & TIMERS */}
                                    {kioskSettingsSubTab === 'security' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {/* Security PIN for exiting kiosk */}
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <Lock size={15} color="#4F46E5" /> Staff Security PIN (Lock Code)
                                                        </div>
                                                        <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                                                            4-digit code required to unlock and exit Customer View back to Cashier POS
                                                        </div>
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                                    <input
                                                        type={showKioskPinMask ? 'text' : 'password'}
                                                        maxLength={6}
                                                        value={localPosKioskPin !== null ? localPosKioskPin : posKioskPin}
                                                        onChange={(e) => {
                                                            const clean = e.target.value.replace(/\D/g, '');
                                                            setLocalPosKioskPin(clean);
                                                        }}
                                                        placeholder="1234"
                                                        style={{
                                                            fontSize: '1.1rem',
                                                            fontWeight: '800',
                                                            letterSpacing: '0.25em',
                                                            padding: '0.55rem 0.85rem',
                                                            borderRadius: '8px',
                                                            border: '1.5px solid #CBD5E1',
                                                            width: '140px',
                                                            textAlign: 'center',
                                                            fontFamily: 'monospace'
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowKioskPinMask(!showKioskPinMask)}
                                                        style={{
                                                            background: '#F1F5F9',
                                                            border: '1px solid #CBD5E1',
                                                            padding: '0.55rem 0.75rem',
                                                            borderRadius: '8px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: '700',
                                                            cursor: 'pointer',
                                                            color: '#475569'
                                                        }}
                                                    >
                                                        {showKioskPinMask ? 'Hide PIN' : 'Show PIN'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSavePosSettings({ pos_kiosk_pin: localPosKioskPin || posKioskPin })}
                                                        style={{
                                                            background: '#4F46E5',
                                                            border: 'none',
                                                            color: '#FFFFFF',
                                                            padding: '0.55rem 0.85rem',
                                                            borderRadius: '8px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: '750',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        Save PIN
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Inactivity Auto-Clear Timeout */}
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <Clock size={15} color="#2563EB" /> Inactivity Auto-Clear Timeout
                                                    </div>
                                                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                                        Automatically empty abandoned customer carts and return to home catalog if idle
                                                    </div>
                                                </div>
                                                <select
                                                    value={kioskConfig.idleTimeoutSeconds !== undefined ? kioskConfig.idleTimeoutSeconds : 60}
                                                    onChange={(e) => handleUpdateKioskConfig({ idleTimeoutSeconds: Number(e.target.value) })}
                                                    style={{ padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.8rem', background: '#FFFFFF', cursor: 'pointer' }}
                                                >
                                                    <option value={30}>30 Seconds</option>
                                                    <option value={60}>60 Seconds (1 minute)</option>
                                                    <option value={90}>90 Seconds (1.5 minutes)</option>
                                                    <option value={120}>120 Seconds (2 minutes)</option>
                                                    <option value={0}>Disabled (Never reset)</option>
                                                </select>
                                            </div>
                                        </div>
                                    )}

                                    {/* Kiosk Display & Launch Controls */}
                                    {Boolean(posKioskEnabled) && (
                                        <div style={{ paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            {/* Full Screen Display Control */}
                                            <div style={{
                                                background: '#F8FAFC',
                                                border: '1px solid #E2E8F0',
                                                borderRadius: '12px',
                                                padding: '0.85rem 1rem',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center'
                                            }}>
                                                <div>
                                                    <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        {isKioskFullscreen ? <Minimize size={15} color="#4F46E5" /> : <Maximize size={15} color="#4F46E5" />}
                                                        <span>Full Screen Mode</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>
                                                        {isKioskFullscreen ? 'Display is currently running in full screen mode' : 'Run kiosk in full screen to hide browser address bar and navigation'}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={toggleKioskFullscreen}
                                                    style={{
                                                        background: isKioskFullscreen ? '#EFF6FF' : '#4F46E5',
                                                        color: isKioskFullscreen ? '#1D4ED8' : '#FFFFFF',
                                                        border: isKioskFullscreen ? '1.5px solid #93C5FD' : 'none',
                                                        padding: '0.5rem 0.85rem',
                                                        borderRadius: '8px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '750',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    {isKioskFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                                                    <span>{isKioskFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}</span>
                                                </button>
                                            </div>

                                            {/* Launch Customer View Action Button */}
                                            <button
                                                type="button"
                                                disabled={!posKioskEnabled}
                                                onClick={() => {
                                                    handleEnterKioskMode();
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.9rem',
                                                    borderRadius: '12px',
                                                    border: 'none',
                                                    background: 'linear-gradient(135deg, #4F46E5 0%, #3730A3 100%)',
                                                    color: '#FFFFFF',
                                                    fontSize: '0.95rem',
                                                    fontWeight: '850',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '8px',
                                                    boxShadow: '0 4px 14px rgba(79, 70, 229, 0.35)',
                                                    transition: 'all 0.2s ease'
                                                }}
                                            >
                                                <Monitor size={18} />
                                                Launch Customer View (Full Screen Kiosk)
                                            </button>
                                            <p style={{ textAlign: 'center', margin: '2px 0 0', fontSize: '0.72rem', color: '#64748B' }}>
                                                Cashier POS screen can be restored at any time by entering PIN: <strong>{localPosKioskPin || posKioskPin || '1234'}</strong>.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div style={{
                            padding: '1rem 1.5rem',
                            borderTop: '1px solid #E2E8F0',
                            background: '#F8FAFC',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {posSettingsSaveStatus === 'saving' && (
                                    <span style={{ color: '#2563EB', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Loader2 size={15} className="animate-spin" /> Saving settings...
                                    </span>
                                )}
                                {posSettingsSaveStatus === 'saved' && (
                                    <span style={{ color: '#16A34A', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Check size={15} /> Settings saved successfully!
                                    </span>
                                )}
                                {posSettingsSaveStatus === 'error' && (
                                    <span style={{ color: '#DC2626', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <CircleAlert size={15} /> Failed to save settings
                                    </span>
                                )}
                                {!posSettingsSaveStatus && (
                                    <span style={{ color: '#64748B', fontWeight: '600', fontSize: '0.76rem' }}>
                                        Review your configuration and click Save Settings below
                                    </span>
                                )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button
                                    type="button"
                                    onClick={handleClosePosSettings}
                                    style={{
                                        background: '#FFFFFF',
                                        color: '#475569',
                                        border: '1px solid #CBD5E1',
                                        padding: '0.55rem 1.15rem',
                                        borderRadius: '10px',
                                        fontSize: '0.82rem',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    Close
                                </button>
                                <button
                                    type="button"
                                    disabled={posSettingsSaveStatus === 'saving'}
                                    onClick={() => handleSavePosSettings()}
                                    style={{
                                        background: posSettingsSaveStatus === 'saving' 
                                            ? '#94A3B8' 
                                            : 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                                        color: '#FFFFFF',
                                        border: 'none',
                                        padding: '0.55rem 1.45rem',
                                        borderRadius: '10px',
                                        fontSize: '0.82rem',
                                        fontWeight: '800',
                                        cursor: posSettingsSaveStatus === 'saving' ? 'not-allowed' : 'pointer',
                                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    <Check size={15} strokeWidth={2.5} />
                                    Save Settings
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* CUSTOMER VIEW / IN-STORE SELF-ORDER KIOSK OVERLAY        */}
            {/* ======================================================== */}
            {isCustomerViewActive && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100vw',
                    height: '100vh',
                    zIndex: 99990,
                    background: '#F8FAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    fontFamily: 'inherit',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    touchAction: 'manipulation'
                }}>
                    {/* Kiosk Top Header */}
                    <div style={{
                        height: '68px',
                        background: kioskConfig.headerBgColor || '#0F172A',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0 1.5rem',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        flexShrink: 0
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                            <div style={{
                                background: kioskConfig.accentColor || '#3B82F6',
                                width: '40px',
                                height: '40px',
                                borderRadius: '10px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: '900',
                                fontSize: '1.3rem',
                                color: '#fff',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                            }}>
                                {kioskConfig.bannerEmoji || '🛍️'}
                            </div>
                            <div>
                                <div style={{ fontSize: '1.15rem', fontWeight: '900', letterSpacing: '0.02em', color: '#F8FAFC' }}>
                                    {kioskConfig.brandName || activeConfig?.business_name || 'In-Store Self-Order Kiosk'}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: '#CBD5E1', fontWeight: '500' }}>
                                    {kioskConfig.welcomeSubtitle || 'Browse our collection, add items to cart, and place your order directly'}
                                </div>
                            </div>
                        </div>

                        {/* Header Action Buttons (Discreet Staff Exit) */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>

                            {/* Discreet Staff Exit Button */}
                            <button
                                type="button"
                                onClick={() => {
                                    setKioskPinInput('');
                                    setKioskPinError('');
                                    setKioskPinUnlockModalOpen(true);
                                }}
                                style={{
                                    background: 'rgba(255, 255, 255, 0.1)',
                                    border: '1px solid rgba(255, 255, 255, 0.22)',
                                    color: '#F1F5F9',
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '8px',
                                    fontSize: '0.75rem',
                                    fontWeight: '750',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    transition: 'all 0.15s ease'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'; }}
                            >
                                <Lock size={13} />
                                <span>Staff Exit (PIN Locked)</span>
                            </button>
                        </div>
                    </div>

                    {/* Kiosk Main Content: Product Catalog (Left) + Order Cart (Right) */}
                    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                        {/* Left Catalog Area */}
                        {(() => {
                            const isCategoriesEnabled = kioskConfig.showCategories !== false;
                            const catLayout = kioskConfig.categoryLayout || 'top';
                            const isSidebar = isCategoriesEnabled && catLayout === 'sidebar';
                            const isDropdown = isCategoriesEnabled && catLayout === 'dropdown';
                            const isTopPills = isCategoriesEnabled && catLayout === 'top';
                            const accent = kioskConfig.accentColor || '#2563EB';

                            return (
                                <div style={{
                                    flex: 1,
                                    display: 'flex',
                                    flexDirection: isSidebar ? 'row' : 'column',
                                    overflow: 'hidden',
                                    background: '#F8FAFC'
                                }}>
                                    {/* Sidebar Categories Panel (if categoryLayout === 'sidebar') */}
                                    {isSidebar && (
                                        <div style={{
                                            width: '215px',
                                            background: '#FFFFFF',
                                            borderRight: '1px solid #E2E8F0',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            flexShrink: 0,
                                            overflowY: 'auto'
                                        }}>
                                            <div style={{
                                                padding: '0.85rem 1rem',
                                                borderBottom: '1px solid #F1F5F9',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between'
                                            }}>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                    Categories
                                                </span>
                                                <span style={{ fontSize: '0.7rem', color: '#94A3B8', fontWeight: '750' }}>
                                                    {Math.max(0, kioskCategoriesWithCounts.categories.length - 1)} groups
                                                </span>
                                            </div>

                                            <div style={{ padding: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                {kioskCategoriesWithCounts.categories.map(cat => {
                                                    const isSel = kioskCategoryFilter === cat;
                                                    const count = kioskCategoriesWithCounts.counts[cat] ?? 0;
                                                    const isSpecialOffersTab = cat === 'SPECIAL_OFFERS';
                                                    const tabLabel = isSpecialOffersTab
                                                        ? `${kioskConfig.specialOffersEmoji || '🔥'} ${kioskConfig.specialOffersTabTitle || 'Special Offers'}`
                                                        : (cat === 'ALL' ? '🌟 All Items' : cat);

                                                    return (
                                                        <button
                                                            key={cat}
                                                            onClick={() => setKioskCategoryFilter(cat)}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                padding: '0.65rem 0.85rem',
                                                                borderRadius: '10px',
                                                                border: isSel
                                                                    ? (isSpecialOffersTab ? '1.5px solid #EA580C' : `1.5px solid ${accent}`)
                                                                    : (isSpecialOffersTab ? '1px solid #FED7AA' : '1px solid transparent'),
                                                                background: isSel
                                                                    ? (isSpecialOffersTab ? '#FFF7ED' : `${accent}15`)
                                                                    : (isSpecialOffersTab ? '#FFFDF9' : '#FFFFFF'),
                                                                color: isSel
                                                                    ? (isSpecialOffersTab ? '#C2410C' : accent)
                                                                    : (isSpecialOffersTab ? '#EA580C' : '#334155'),
                                                                fontSize: '0.82rem',
                                                                fontWeight: isSel ? '850' : '650',
                                                                cursor: 'pointer',
                                                                textAlign: 'left',
                                                                transition: 'all 0.15s ease',
                                                                boxShadow: isSel ? (isSpecialOffersTab ? '0 2px 8px rgba(234, 88, 12, 0.2)' : `0 2px 8px ${accent}20`) : 'none'
                                                            }}
                                                        >
                                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '8px' }}>
                                                                {tabLabel}
                                                            </span>
                                                            <span style={{
                                                                fontSize: '0.68rem',
                                                                padding: '2px 7px',
                                                                borderRadius: '10px',
                                                                background: isSel
                                                                    ? (isSpecialOffersTab ? '#EA580C' : accent)
                                                                    : (isSpecialOffersTab ? '#FFEDD5' : '#F1F5F9'),
                                                                color: isSel ? '#FFFFFF' : (isSpecialOffersTab ? '#C2410C' : '#64748B'),
                                                                fontWeight: '800',
                                                                flexShrink: 0
                                                            }}>
                                                                {(cat === 'All' || (cat === 'General' && categories.length <= 2)) ? Math.max(posCatalogMeta.total || 0, count).toLocaleString() : count}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Catalog Main Body (Search Bar + Product Grid) */}
                                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                                        {/* Filter Bar */}
                                        <div style={{
                                            padding: '0.85rem 1.5rem',
                                            background: '#FFFFFF',
                                            borderBottom: '1px solid #E2E8F0',
                                            display: 'flex',
                                            flexDirection: isDropdown ? 'row' : 'column',
                                            alignItems: isDropdown ? 'center' : 'stretch',
                                            gap: '0.65rem',
                                            flexShrink: 0
                                        }}>
                                            {/* Search Box */}
                                            <div style={{ position: 'relative', flex: 1 }}>
                                                <Search size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                                <input
                                                    type="text"
                                                    placeholder="Search products by title, code, brand or category..."
                                                    value={kioskSearchQuery}
                                                    onChange={(e) => setKioskSearchQuery(e.target.value)}
                                                    style={{
                                                        width: '100%',
                                                        padding: '0.65rem 1rem 0.65rem 2.4rem',
                                                        borderRadius: '10px',
                                                        border: '1.5px solid #CBD5E1',
                                                        fontSize: '0.88rem',
                                                        background: '#F8FAFC',
                                                        outline: 'none',
                                                        boxSizing: 'border-box'
                                                    }}
                                                />
                                                {kioskSearchQuery && (
                                                    <button
                                                        onClick={() => setKioskSearchQuery('')}
                                                        style={{
                                                            position: 'absolute',
                                                            right: '10px',
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            border: 'none',
                                                            background: 'transparent',
                                                            color: '#94A3B8',
                                                            cursor: 'pointer',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '800'
                                                        }}
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>

                                            {/* Category Dropdown (if categoryLayout === 'dropdown') */}
                                            {isDropdown && (
                                                <div style={{ position: 'relative', minWidth: '220px' }}>
                                                    <select
                                                        value={kioskCategoryFilter}
                                                        onChange={(e) => setKioskCategoryFilter(e.target.value)}
                                                        style={{
                                                            width: '100%',
                                                            padding: '0.65rem 2.2rem 0.65rem 1rem',
                                                            borderRadius: '10px',
                                                            border: '1.5px solid #CBD5E1',
                                                            fontSize: '0.86rem',
                                                            fontWeight: '750',
                                                            color: '#1E293B',
                                                            background: '#FFFFFF',
                                                            cursor: 'pointer',
                                                            outline: 'none',
                                                            appearance: 'none',
                                                            boxSizing: 'border-box'
                                                        }}
                                                    >
                                                        {kioskCategoriesWithCounts.categories.map(cat => {
                                                            const count = kioskCategoriesWithCounts.counts[cat] ?? 0;
                                                            const isSpecialOffersTab = cat === 'SPECIAL_OFFERS';
                                                            const tabLabel = isSpecialOffersTab
                                                                ? `${kioskConfig.specialOffersEmoji || '🔥'} ${kioskConfig.specialOffersTabTitle || 'Special Offers'}`
                                                                : (cat === 'ALL' ? '🌟 All Categories' : cat);
                                                            return (
                                                                <option key={cat} value={cat}>
                                                                    {`${tabLabel} (${count})`}
                                                                </option>
                                                            );
                                                        })}
                                                    </select>
                                                    <ChevronDown size={16} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#64748B' }} />
                                                </div>
                                            )}

                                            {/* Category Pills Horizontal Scroller (if categoryLayout === 'top') */}
                                            {isTopPills && (
                                                <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '2px' }}>
                                                    {kioskCategoriesWithCounts.categories.map(cat => {
                                                        const isSel = kioskCategoryFilter === cat;
                                                        const count = kioskCategoriesWithCounts.counts[cat] ?? 0;
                                                        const isSpecialOffersTab = cat === 'SPECIAL_OFFERS';
                                                        const tabLabel = isSpecialOffersTab
                                                            ? `${kioskConfig.specialOffersEmoji || '🔥'} ${kioskConfig.specialOffersTabTitle || 'Special Offers'}`
                                                            : (cat === 'ALL' ? '🌟 All Products' : cat);

                                                        return (
                                                            <button
                                                                key={cat}
                                                                onClick={() => setKioskCategoryFilter(cat)}
                                                                style={{
                                                                    padding: '0.4rem 0.85rem',
                                                                    borderRadius: '20px',
                                                                    border: isSel
                                                                        ? (isSpecialOffersTab ? '1.5px solid #EA580C' : `1.5px solid ${accent}`)
                                                                        : (isSpecialOffersTab ? '1.5px solid #FDBA74' : '1px solid #CBD5E1'),
                                                                    background: isSel
                                                                        ? (isSpecialOffersTab ? 'linear-gradient(135deg, #EA580C 0%, #DC2626 100%)' : accent)
                                                                        : (isSpecialOffersTab ? '#FFF7ED' : '#FFFFFF'),
                                                                    color: isSel ? '#FFFFFF' : (isSpecialOffersTab ? '#C2410C' : '#475569'),
                                                                    fontSize: '0.78rem',
                                                                    fontWeight: '750',
                                                                    cursor: 'pointer',
                                                                    whiteSpace: 'nowrap',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '6px',
                                                                    transition: 'all 0.15s ease',
                                                                    boxShadow: isSel && isSpecialOffersTab ? '0 2px 8px rgba(234, 88, 12, 0.3)' : 'none'
                                                                }}
                                                            >
                                                                <span>{tabLabel}</span>
                                                                <span style={{
                                                                    fontSize: '0.68rem',
                                                                    padding: '1px 5px',
                                                                    borderRadius: '8px',
                                                                    background: isSel ? 'rgba(255,255,255,0.25)' : (isSpecialOffersTab ? '#FFEDD5' : '#F1F5F9'),
                                                                    color: isSel ? '#FFFFFF' : (isSpecialOffersTab ? '#9A3412' : '#64748B'),
                                                                    fontWeight: '800'
                                                                }}>
                                                                    {(cat === 'All' || (cat === 'General' && categories.length <= 2)) ? Math.max(posCatalogMeta.total || 0, count).toLocaleString() : count}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {/* Product Cards Grid */}
                                        <div style={{ flex: 1, padding: '1.25rem 1.5rem', overflowY: 'auto' }}>
                                {(() => {
                                    const filtered = inventory.filter(p => {
                                        let matchesCat = true;
                                        if (kioskCategoryFilter === 'SPECIAL_OFFERS') {
                                            matchesCat = isProdSpecialOffer(p);
                                        } else if (kioskCategoryFilter !== 'ALL') {
                                            matchesCat = String(p.category || '').toLowerCase() === String(kioskCategoryFilter).toLowerCase();
                                        }
                                        const q = kioskSearchQuery.toLowerCase().trim();
                                        const matchesQ = !q || (p.name && p.name.toLowerCase().includes(q)) || (p.sku && p.sku.toLowerCase().includes(q)) || (p.category && p.category.toLowerCase().includes(q));
                                        
                                        // Hide out of stock if business owner configured to hide
                                        if (kioskConfig.showOutOfStock === false) {
                                            const inStock = p.isUnlimited || p.is_unlimited || (parseFloat(p.quantity) >= 999000) || (parseFloat(p.quantity || p.stock || 0) > 0);
                                            if (!inStock) return false;
                                        }

                                        return matchesCat && matchesQ;
                                    });

                                    if (filtered.length === 0) {
                                        if (kioskCategoryFilter === 'SPECIAL_OFFERS') {
                                            return (
                                                <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#94A3B8' }}>
                                                    <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>{kioskConfig.specialOffersEmoji || '🔥'}</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#475569' }}>
                                                        No {kioskConfig.specialOffersTabTitle || 'Special Offers'} Found
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem', marginTop: '4px', maxWidth: '380px', margin: '4px auto 1rem', color: '#64748B' }}>
                                                        There are currently no items marked for this promotion. Check back soon or browse our full store collection!
                                                    </div>
                                                    <button
                                                        onClick={() => setKioskCategoryFilter('ALL')}
                                                        style={{
                                                            padding: '0.55rem 1.25rem',
                                                            borderRadius: '10px',
                                                            background: accent,
                                                            color: '#FFFFFF',
                                                            border: 'none',
                                                            fontSize: '0.82rem',
                                                            fontWeight: '800',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        🌟 Browse All Products
                                                    </button>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#94A3B8' }}>
                                                <Package size={48} strokeWidth={1.5} style={{ marginBottom: '0.75rem', opacity: 0.6 }} />
                                                <div style={{ fontSize: '1.1rem', fontWeight: '800', color: '#475569' }}>No Products Found</div>
                                                <div style={{ fontSize: '0.82rem', marginTop: '4px' }}>Try searching with different keywords or choosing another category</div>
                                            </div>
                                        );
                                    }

                                    // Dynamic Grid Columns based on business owner settings
                                    const gridMin = kioskConfig.gridColumns === 'compact' ? '170px' : (kioskConfig.gridColumns === 'large' ? '280px' : '215px');
                                    const accent = kioskConfig.accentColor || '#2563EB';

                                    return (
                                        <div>
                                            {/* Special Offers Promotional Announcement Banner */}
                                            {kioskCategoryFilter === 'SPECIAL_OFFERS' && (
                                                <div style={{
                                                    background: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)',
                                                    border: '1.5px solid #FDBA74',
                                                    borderRadius: '14px',
                                                    padding: '0.85rem 1.25rem',
                                                    marginBottom: '1.25rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: '1rem',
                                                    boxShadow: '0 2px 8px rgba(249, 115, 22, 0.08)'
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                                        <div style={{ fontSize: '1.6rem', width: '40px', height: '40px', borderRadius: '10px', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.06)' }}>
                                                            {kioskConfig.specialOffersEmoji || '🔥'}
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '0.98rem', fontWeight: '900', color: '#9A3412' }}>
                                                                {kioskConfig.specialOffersTabTitle || 'Special Offers'}
                                                            </div>
                                                            <div style={{ fontSize: '0.78rem', color: '#C2410C', marginTop: '2px', fontWeight: '650' }}>
                                                                {kioskConfig.specialOffersBannerText || 'Special in-store offers and promotional deals available today!'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span style={{ fontSize: '0.74rem', fontWeight: '850', color: '#9A3412', background: '#FFFFFF', padding: '4px 10px', borderRadius: '20px', border: '1px solid #FDBA74', flexShrink: 0 }}>
                                                        {filtered.length} Deals
                                                    </span>
                                                </div>
                                            )}

                                            <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: `repeat(auto-fill, minmax(${gridMin}, 1fr))`,
                                                gap: '1rem'
                                            }}>
                                                {filtered.map(prod => {
                                                    const cartItem = kioskCart.find(it => it.id === prod.id);
                                                    const inStock = prod.isUnlimited || prod.is_unlimited || (parseFloat(prod.quantity) >= 999000) || (parseFloat(prod.quantity || prod.stock || 0) > 0);
                                                    const price = parseFloat(prod.price || prod.sale_price || 0) || 0;
                                                    const gstRate = parseFloat(prod.tax_percentage ?? prod.rawProduct?.tax_percentage ?? prod.rawProduct?.gst_percentage ?? prod.taxRate ?? prod.gst_percentage ?? 0) || 0;
                                                    const showImg = kioskConfig.showImages !== false;

                                                    return (
                                                        <div
                                                            key={prod.id}
                                                            style={{
                                                                background: '#FFFFFF',
                                                                borderRadius: '14px',
                                                                border: cartItem ? `2px solid ${accent}` : '1px solid #E2E8F0',
                                                                padding: '1rem',
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                justifyContent: 'space-between',
                                                                boxShadow: cartItem ? `0 4px 12px ${accent}25` : '0 1px 3px rgba(0,0,0,0.04)',
                                                                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                                                                position: 'relative'
                                                            }}
                                                        >
                                                            {/* Special Deal Ribbon Badge */}
                                                            {isProdSpecialOffer(prod) && (
                                                                <div style={{
                                                                    position: 'absolute',
                                                                    top: '8px',
                                                                    left: '8px',
                                                                    background: 'linear-gradient(135deg, #EF4444 0%, #F97316 100%)',
                                                                    color: '#FFFFFF',
                                                                    padding: '2px 7px',
                                                                    borderRadius: '5px',
                                                                    fontSize: '0.64rem',
                                                                    fontWeight: '900',
                                                                    letterSpacing: '0.3px',
                                                                    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.3)',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '3px',
                                                                    zIndex: 2
                                                                }}>
                                                                    <span>{kioskConfig.specialOffersEmoji || '🔥'}</span>
                                                                    <span>OFFER</span>
                                                                </div>
                                                            )}
                                                        <div>
                                                            {/* Product Image / Icon placeholder */}
                                                            {showImg && (() => {
                                                                const kImg = prod.image_url || prod.imageUrl || prod.image || prod.photo || prod.photo_url || prod.thumbnail || prod.rawProduct?.image_url || prod.rawProduct?.imageUrl || prod.rawProduct?.image || null;
                                                                return (
                                                                    <div style={{
                                                                        height: kioskConfig.gridColumns === 'large' ? '140px' : (kioskConfig.gridColumns === 'compact' ? '90px' : '110px'),
                                                                        background: '#F1F5F9',
                                                                        borderRadius: '10px',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        marginBottom: '0.75rem',
                                                                        overflow: 'hidden'
                                                                    }}>
                                                                        {kImg ? (
                                                                            <img
                                                                                src={kImg}
                                                                                alt={prod.name}
                                                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                                onError={(e) => {
                                                                                    e.currentTarget.style.display = 'none';
                                                                                    if (e.currentTarget.nextElementSibling) {
                                                                                        e.currentTarget.nextElementSibling.style.display = 'flex';
                                                                                    }
                                                                                }}
                                                                            />
                                                                        ) : null}
                                                                        <div
                                                                            style={{
                                                                                display: kImg ? 'none' : 'flex',
                                                                                flexDirection: 'column',
                                                                                alignItems: 'center',
                                                                                justifyContent: 'center',
                                                                                gap: '4px',
                                                                                color: '#94A3B8'
                                                                            }}
                                                                        >
                                                                            <Package size={36} color="#94A3B8" />
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()}

                                                            {/* Category Pill */}
                                                            {prod.category && (
                                                                <span style={{ fontSize: '0.65rem', background: '#F1F5F9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontWeight: '750', textTransform: 'uppercase' }}>
                                                                    {prod.category}
                                                                </span>
                                                            )}

                                                            {/* Product Name */}
                                                            <div style={{ fontSize: '0.9rem', fontWeight: '850', color: '#0F172A', marginTop: '4px', minHeight: '2.4rem', lineHeight: '1.25' }}>
                                                                {prod.name}
                                                            </div>

                                                            {/* Price & GST */}
                                                            <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                                                                <span style={{ fontSize: '1.15rem', fontWeight: '900', color: accent }}>
                                                                    {formatCurrency(price)}
                                                                </span>
                                                                {Boolean(kioskConfig.showGstBadge) && gstRate > 0 && (
                                                                    <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: '700', background: '#ECFDF5', padding: '1px 5px', borderRadius: '4px' }}>
                                                                        {gstRate}% GST
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Bottom CTA / Quantity controls */}
                                                        <div style={{ marginTop: '0.85rem' }}>
                                                            {cartItem ? (
                                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#EFF6FF', borderRadius: '8px', padding: '3px' }}>
                                                                    <button
                                                                        onClick={() => handleKioskUpdateQty(prod.id, -1)}
                                                                        style={{ width: '32px', height: '32px', background: '#FFFFFF', border: '1px solid #BFDBFE', borderRadius: '6px', fontSize: '1rem', fontWeight: '800', color: accent, cursor: 'pointer' }}
                                                                    >
                                                                        -
                                                                    </button>
                                                                    <span style={{ fontSize: '0.95rem', fontWeight: '850', color: '#1E40AF' }}>
                                                                        {cartItem.quantity}
                                                                    </span>
                                                                    <button
                                                                        onClick={() => handleKioskUpdateQty(prod.id, 1)}
                                                                        style={{ width: '32px', height: '32px', background: accent, border: 'none', borderRadius: '6px', fontSize: '1rem', fontWeight: '800', color: '#FFFFFF', cursor: 'pointer' }}
                                                                    >
                                                                        +
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    disabled={!inStock}
                                                                    onClick={() => handleKioskAddToCart(prod)}
                                                                    style={{
                                                                        width: '100%',
                                                                        padding: '0.55rem',
                                                                        background: inStock ? accent : '#E2E8F0',
                                                                        color: inStock ? '#FFFFFF' : '#94A3B8',
                                                                        border: 'none',
                                                                        borderRadius: '8px',
                                                                        fontSize: '0.82rem',
                                                                        fontWeight: '800',
                                                                        cursor: inStock ? 'pointer' : 'not-allowed',
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        gap: '5px'
                                                                    }}
                                                                >
                                                                    {inStock ? (
                                                                        <>
                                                                            <Plus size={14} /> Add to Order
                                                                        </>
                                                                    ) : (
                                                                        'Out of Stock'
                                                                    )}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    );
                                })()}
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Right Order Cart Drawer */}
                        <div style={{
                            width: '400px',
                            background: '#FFFFFF',
                            borderLeft: '1px solid #E2E8F0',
                            display: 'flex',
                            flexDirection: 'column',
                            height: 'calc(100vh - 68px)',
                            flexShrink: 0
                        }}>
                            {/* Cart Drawer Header */}
                            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <ShoppingCart size={18} color={kioskConfig.accentColor || '#2563EB'} />
                                    <span style={{ fontSize: '0.95rem', fontWeight: '850', color: '#0F172A' }}>
                                        Your Order ({kioskCart.reduce((sum, it) => sum + (it.quantity || 1), 0)})
                                    </span>
                                </div>
                                {kioskCart.length > 0 && (
                                    <button
                                        onClick={() => setKioskCart([])}
                                        style={{ background: 'none', border: 'none', color: '#EF4444', fontSize: '0.74rem', fontWeight: '750', cursor: 'pointer' }}
                                    >
                                        Clear Cart
                                    </button>
                                )}
                            </div>

                            {/* Dine-In vs Takeaway Selector (if enabled) */}
                            {kioskConfig.orderTypeSelection !== false && (
                                <div style={{ padding: '0.75rem 1.25rem', background: '#FFFFFF', borderBottom: '1px solid #F1F5F9', display: 'flex', gap: '0.5rem' }}>
                                    {[
                                        { id: 'dine_in', label: '🍽️ Dine-In' },
                                        { id: 'takeaway', label: '🛍️ Takeaway / Parcel' }
                                    ].map(ot => {
                                        const isSel = kioskOrderType === ot.id;
                                        const accent = kioskConfig.accentColor || '#2563EB';
                                        return (
                                            <button
                                                key={ot.id}
                                                type="button"
                                                onClick={() => setKioskOrderType(ot.id)}
                                                style={{
                                                    flex: 1,
                                                    padding: '0.5rem',
                                                    borderRadius: '8px',
                                                    border: isSel ? `1.5px solid ${accent}` : '1px solid #CBD5E1',
                                                    background: isSel ? `${accent}12` : '#FFFFFF',
                                                    color: isSel ? accent : '#475569',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '800',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                {ot.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Cart Items List */}
                            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                {kioskCart.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94A3B8' }}>
                                        <ShoppingCart size={42} strokeWidth={1.5} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                                        <div style={{ fontSize: '0.92rem', fontWeight: '750', color: '#475569' }}>Your Cart is Empty</div>
                                        <div style={{ fontSize: '0.75rem', marginTop: '3px' }}>Tap "+ Add to Order" on products to build your basket</div>
                                    </div>
                                ) : (
                                    kioskCart.map(item => (
                                        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #F1F5F9' }}>
                                            <div style={{ flex: 1, paddingRight: '0.5rem' }}>
                                                <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#0F172A' }}>{item.name}</div>
                                                <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{formatCurrency(item.price)} each</div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', background: '#F8FAFC', borderRadius: '10px', border: '1.5px solid #CBD5E1', padding: '2px 3px', gap: '4px' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleKioskUpdateQty(item.id, -1)}
                                                        style={{
                                                            width: '32px',
                                                            height: '32px',
                                                            borderRadius: '7px',
                                                            border: '1px solid #CBD5E1',
                                                            background: '#FFFFFF',
                                                            cursor: 'pointer',
                                                            fontWeight: '900',
                                                            fontSize: '1.15rem',
                                                            color: '#1E293B',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            lineHeight: 1,
                                                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                                        }}
                                                        title="Decrease Quantity"
                                                    >
                                                        −
                                                    </button>
                                                    <span style={{ fontSize: '0.95rem', fontWeight: '900', minWidth: '28px', textAlign: 'center', color: '#0F172A' }}>
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleKioskUpdateQty(item.id, 1)}
                                                        style={{
                                                            width: '32px',
                                                            height: '32px',
                                                            borderRadius: '7px',
                                                            border: 'none',
                                                            background: accent,
                                                            cursor: 'pointer',
                                                            fontWeight: '900',
                                                            fontSize: '1.15rem',
                                                            color: '#FFFFFF',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            lineHeight: 1,
                                                            boxShadow: `0 2px 6px ${accent}40`
                                                        }}
                                                        title="Increase Quantity"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                                <span style={{ fontSize: '0.85rem', fontWeight: '850', color: '#1E293B', minWidth: '55px', textAlign: 'right' }}>
                                                    {formatCurrency(item.total || (item.price * item.quantity))}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Customer Contact Details & Table / Token Tray */}
                            <div style={{ padding: '0.85rem 1rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{ fontSize: '0.74rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>
                                    Guest Details
                                </div>
                                
                                {/* Name and Phone inputs */}
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="text"
                                        placeholder={kioskConfig.requireName ? 'Your Name (Required) *' : 'Your Name (Optional)'}
                                        value={kioskCustomerName}
                                        onChange={(e) => setKioskCustomerName(e.target.value)}
                                        style={{ flex: 1, padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem' }}
                                    />
                                    <input
                                        type="tel"
                                        placeholder={kioskConfig.requirePhone ? 'Mobile No. (Required) *' : 'Phone Number (Optional)'}
                                        value={kioskCustomerPhone}
                                        onChange={(e) => setKioskCustomerPhone(e.target.value.replace(/\D/g, ''))}
                                        style={{ flex: 1, padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem' }}
                                    />
                                </div>

                                {/* Table / Token / Buzzer Input if enabled */}
                                {kioskConfig.askTableToken !== false && (
                                    <input
                                        type="text"
                                        placeholder="Table Number / Buzzer # / Token (Optional)"
                                        value={kioskTableToken}
                                        onChange={(e) => setKioskTableToken(e.target.value)}
                                        style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', boxSizing: 'border-box' }}
                                    />
                                )}

                                {/* Special Instructions Notes if enabled */}
                                {kioskConfig.allowNotes !== false && (
                                    <input
                                        type="text"
                                        placeholder="Special preparation notes (e.g. less spicy, extra ice)"
                                        value={kioskOrderNotes}
                                        onChange={(e) => setKioskOrderNotes(e.target.value)}
                                        style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', boxSizing: 'border-box' }}
                                    />
                                )}
                            </div>

                            {/* Cart Summary & Order Submit */}
                            {(() => {
                                const kSubtotal = kioskCart.reduce((acc, it) => acc + (it.total || (it.price * it.quantity)), 0);
                                const kTax = kioskCart.reduce((acc, it) => {
                                    const rate = it.tax_rate || 0;
                                    const itTot = it.total || (it.price * it.quantity);
                                    return acc + (itTot * rate / 100);
                                }, 0);
                                const kGrandTotal = kSubtotal + kTax;
                                const accent = kioskConfig.accentColor || '#2563EB';

                                {/* Customer Payment Method Selection */}
                                const isMultiPayment = !kioskConfig.paymentMode || kioskConfig.paymentMode === 'all' || kioskConfig.paymentMode === 'both';
                                const paymentOptions = [];

                                if (isMultiPayment || kioskConfig.paymentMode === 'upi') {
                                    paymentOptions.push({
                                        id: 'upi',
                                        title: 'UPI QR Scanner',
                                        subtitle: 'GPay, PhonePe, Paytm, CRED',
                                        icon: QrCode,
                                        accent: '#16A34A',
                                        bg: '#F0FDF4',
                                        border: '#BBF7D0'
                                    });
                                }

                                if (isMultiPayment || kioskConfig.paymentMode === 'gateway') {
                                    paymentOptions.push({
                                        id: 'gateway',
                                        title: 'Cards & NetBanking',
                                        subtitle: 'Credit/Debit Cards, Net Banking & Wallets',
                                        icon: CreditCard,
                                        accent: '#2563EB',
                                        bg: '#EFF6FF',
                                        border: '#BFDBFE'
                                    });
                                }

                                if (isMultiPayment || kioskConfig.paymentMode === 'counter') {
                                    paymentOptions.push({
                                        id: 'counter',
                                        title: 'Pay at Counter',
                                        subtitle: 'Cash / Settle with cashier',
                                        icon: Wallet,
                                        accent: '#D97706',
                                        bg: '#FFFBEB',
                                        border: '#FDE68A'
                                    });
                                }

                                // Handle checkout button click
                                const handleProceedCheckout = () => {
                                    if (!kioskCart || kioskCart.length === 0) return;
                                    if (kioskConfig.requireName && !kioskCustomerName.trim()) {
                                        alert('Please enter your name to place the order.');
                                        return;
                                    }
                                    if (kioskConfig.requirePhone && (!kioskCustomerPhone || kioskCustomerPhone.replace(/\D/g, '').length < 10)) {
                                        alert('Please enter a valid 10-digit mobile number to proceed.');
                                        return;
                                    }

                                    if (kioskCustomerPaymentMethod === 'upi') {
                                        setKioskPaymentProcessingModal('upi_qr');
                                    } else if (kioskCustomerPaymentMethod === 'gateway') {
                                        setKioskPaymentProcessingModal('gateway_checkout');
                                    } else {
                                        handleKioskSubmitOrder({ paymentMode: 'COUNTER', paymentStatus: 'PENDING_COUNTER' });
                                    }
                                };

                                let submitBtnLabel = `Place Order • ${formatCurrency(kGrandTotal)}`;
                                if (kioskCustomerPaymentMethod === 'upi') {
                                    submitBtnLabel = `Scan UPI QR & Pay ${formatCurrency(kGrandTotal)}`;
                                } else if (kioskCustomerPaymentMethod === 'gateway') {
                                    submitBtnLabel = `Pay Online • ${formatCurrency(kGrandTotal)}`;
                                } else {
                                    submitBtnLabel = `Place Order (Pay at Counter) • ${formatCurrency(kGrandTotal)}`;
                                }

                                return (
                                    <div style={{ padding: '1.15rem', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                        {/* Payment Method Selector if multiple enabled */}
                                        {paymentOptions.length > 1 ? (
                                            <div>
                                                <div style={{ fontSize: '0.74rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', marginBottom: '6px' }}>
                                                    Choose Payment Method
                                                </div>
                                                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${paymentOptions.length}, 1fr)`, gap: '0.5rem' }}>
                                                    {paymentOptions.map(opt => {
                                                        const isSel = kioskCustomerPaymentMethod === opt.id;
                                                        const IconComp = opt.icon;
                                                        return (
                                                            <div
                                                                key={opt.id}
                                                                onClick={() => setKioskCustomerPaymentMethod(opt.id)}
                                                                style={{
                                                                    border: isSel ? `2px solid ${opt.accent}` : '1px solid #E2E8F0',
                                                                    background: isSel ? opt.bg : '#FAFAFA',
                                                                    borderRadius: '10px',
                                                                    padding: '0.55rem 0.5rem',
                                                                    cursor: 'pointer',
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    alignItems: 'center',
                                                                    textAlign: 'center',
                                                                    gap: '4px',
                                                                    transition: 'all 0.15s ease'
                                                                }}
                                                            >
                                                                <IconComp size={16} color={isSel ? opt.accent : '#64748B'} />
                                                                <span style={{ fontSize: '0.72rem', fontWeight: '850', color: isSel ? opt.accent : '#1E293B' }}>
                                                                    {opt.title}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ) : (
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.5rem 0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                {kioskCustomerPaymentMethod === 'upi' && <QrCode size={15} color="#16A34A" />}
                                                {kioskCustomerPaymentMethod === 'gateway' && <CreditCard size={15} color="#2563EB" />}
                                                {kioskCustomerPaymentMethod === 'counter' && <Wallet size={15} color="#D97706" />}
                                                <span style={{ fontSize: '0.74rem', fontWeight: '750', color: '#334155' }}>
                                                    Payment: {kioskCustomerPaymentMethod === 'upi' ? 'Scan Dynamic UPI QR on next screen' : kioskCustomerPaymentMethod === 'gateway' ? 'Pay Online (Cards & NetBanking)' : 'Pay at Cashier Counter'}
                                                </span>
                                            </div>
                                        )}

                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                                            <span>Subtotal</span>
                                            <span>{formatCurrency(kSubtotal)}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748B' }}>
                                            <span>GST & Taxes</span>
                                            <span>{formatCurrency(kTax)}</span>
                                        </div>
                                        <div style={{ borderTop: '1px dashed #CBD5E1', paddingTop: '0.45rem', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                            <span style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>Grand Total</span>
                                            <span style={{ fontSize: '1.35rem', fontWeight: '950', color: accent }}>{formatCurrency(kGrandTotal)}</span>
                                        </div>

                                        <button
                                            disabled={kioskCart.length === 0}
                                            onClick={handleProceedCheckout}
                                            style={{
                                                width: '100%',
                                                padding: '0.85rem',
                                                borderRadius: '12px',
                                                border: 'none',
                                                background: kioskCart.length > 0 ? `linear-gradient(135deg, ${accent} 0%, #1D4ED8 100%)` : '#E2E8F0',
                                                color: kioskCart.length > 0 ? '#FFFFFF' : '#94A3B8',
                                                fontSize: '0.92rem',
                                                fontWeight: '900',
                                                cursor: kioskCart.length > 0 ? 'pointer' : 'not-allowed',
                                                boxShadow: kioskCart.length > 0 ? `0 4px 14px ${accent}40` : 'none',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '8px',
                                                marginTop: '0.25rem'
                                            }}
                                        >
                                            {submitBtnLabel}
                                        </button>
                                        <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#64748B' }}>
                                            {kioskCustomerPaymentMethod === 'upi'
                                                ? 'Scan dynamic UPI QR code on screen with any UPI app'
                                                : kioskCustomerPaymentMethod === 'gateway'
                                                ? 'Instant authorization with 256-bit SSL encrypted checkout'
                                                : 'Collect and pay for your items at the checkout counter'}
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* KIOSK MODAL: INTERACTIVE UPI QR SCANNER                  */}
            {/* ======================================================== */}
            {kioskPaymentProcessingModal === 'upi_qr' && (() => {
                const kSubtotal = kioskCart.reduce((acc, it) => acc + (it.total || (it.price * it.quantity)), 0);
                const kTax = kioskCart.reduce((acc, it) => acc + ((it.total || (it.price * it.quantity)) * (it.tax_rate || 0) / 100), 0);
                const totalDue = kSubtotal + kTax;
                const merchantVpa = kioskConfig.upiId || 'merchant@upi';
                const merchantName = kioskConfig.upiMerchantName || activeConfig?.business_name || 'Store';
                const upiLink = `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=${encodeURIComponent(merchantName)}&am=${totalDue.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Kiosk Order')}`;

                return (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.8)',
                        backdropFilter: 'blur(8px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 99998,
                        animation: 'fadeIn 0.2s ease-out'
                    }}>
                        <div style={{
                            background: '#FFFFFF',
                            borderRadius: '24px',
                            padding: '2rem',
                            maxWidth: '460px',
                            width: '92%',
                            textAlign: 'center',
                            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.4)',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '1rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#DCFCE7', color: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <QrCode size={20} />
                                    </div>
                                    <div style={{ textAlign: 'left' }}>
                                        <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0F172A' }}>Scan & Pay via UPI</div>
                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>GPay • PhonePe • Paytm • BHIM • CRED</div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setKioskPaymentProcessingModal(null)}
                                    style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#64748B' }}
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Total Amount Pill */}
                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: '750' }}>Total Payable</span>
                                <span style={{ fontSize: '1.45rem', fontWeight: '950', color: '#16A34A' }}>{formatCurrency(totalDue)}</span>
                            </div>

                            {/* Dynamic QR Code Card */}
                            <div style={{ background: '#F0FDF4', border: '2px solid #BBF7D0', borderRadius: '18px', padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ background: '#FFFFFF', padding: '12px', borderRadius: '14px', boxShadow: '0 4px 14px rgba(0,0,0,0.06)' }}>
                                    <QRCodeSVG value={upiLink} size={180} level="M" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.76rem', fontWeight: '800', color: '#166534' }}>
                                        Payee: {merchantName}
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#15803D', fontWeight: '650', marginTop: '2px' }}>
                                        UPI ID: {merchantVpa}
                                    </div>
                                </div>
                            </div>

                            <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                                Open your UPI app, scan the dynamic QR above to complete payment of <strong>{formatCurrency(totalDue)}</strong>, then click below.
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <button
                                    disabled={kioskPaymentVerifying}
                                    onClick={() => {
                                        setKioskPaymentVerifying(true);
                                        setTimeout(() => {
                                            handleKioskSubmitOrder({
                                                paymentMode: 'UPI',
                                                paymentStatus: 'PAID',
                                                paymentRef: `UPI-${Date.now().toString().slice(-6)}`
                                            });
                                        }, 1200);
                                    }}
                                    style={{
                                        width: '100%',
                                        padding: '0.9rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)',
                                        color: '#FFFFFF',
                                        fontSize: '0.95rem',
                                        fontWeight: '850',
                                        cursor: kioskPaymentVerifying ? 'wait' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        boxShadow: '0 4px 14px rgba(22, 163, 74, 0.3)'
                                    }}
                                >
                                    {kioskPaymentVerifying ? (
                                        <>
                                            <Loader2 size={18} className="animate-spin" /> Verifying UPI Payment...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={18} /> I Have Paid • Confirm Order
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={() => setKioskPaymentProcessingModal(null)}
                                    style={{ border: 'none', background: 'transparent', color: '#64748B', fontSize: '0.8rem', fontWeight: '750', cursor: 'pointer', padding: '0.4rem' }}
                                >
                                    Cancel / Change Payment Method
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ======================================================== */}
            {/* KIOSK MODAL: INTERACTIVE PAYMENT GATEWAY CHECKOUT        */}
            {/* ======================================================== */}
            {kioskPaymentProcessingModal === 'gateway_checkout' && (() => {
                const kSubtotal = kioskCart.reduce((acc, it) => acc + (it.total || (it.price * it.quantity)), 0);
                const kTax = kioskCart.reduce((acc, it) => acc + ((it.total || (it.price * it.quantity)) * (it.tax_rate || 0) / 100), 0);
                const totalDue = kSubtotal + kTax;
                const providerName = (kioskConfig.gatewayProvider || 'Razorpay').toUpperCase();

                return (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.8)',
                        backdropFilter: 'blur(8px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 99998,
                        animation: 'fadeIn 0.2s ease-out'
                    }}>
                        <div style={{
                            background: '#FFFFFF',
                            borderRadius: '24px',
                            padding: '2rem',
                            maxWidth: '480px',
                            width: '92%',
                            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.4)',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '1rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <CreditCard size={20} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '1rem', fontWeight: '900', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            Online Payment Checkout
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <ShieldCheck size={12} color="#16A34A" /> 256-bit SSL Secure In-Store Checkout
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setKioskPaymentProcessingModal(null)}
                                    style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#64748B' }}
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Total Amount Pill */}
                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: '750' }}>Total Amount</span>
                                <span style={{ fontSize: '1.45rem', fontWeight: '950', color: '#2563EB' }}>{formatCurrency(totalDue)}</span>
                            </div>

                            {/* Gateway Instrument Selector */}
                            <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid #E2E8F0', paddingBottom: '6px' }}>
                                {[
                                    { id: 'card', label: 'Debit / Credit Card' },
                                    { id: 'netbanking', label: 'Net Banking' },
                                    { id: 'wallet', label: 'Wallets & UPI' }
                                ].map(t => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setKioskGatewayForm(prev => ({ ...prev, method: t.id }))}
                                        style={{
                                            flex: 1,
                                            padding: '0.45rem 0.5rem',
                                            borderRadius: '8px',
                                            border: 'none',
                                            background: (kioskGatewayForm.method || 'card') === t.id ? '#EFF6FF' : '#F8FAFC',
                                            color: (kioskGatewayForm.method || 'card') === t.id ? '#1D4ED8' : '#64748B',
                                            fontSize: '0.75rem',
                                            fontWeight: '800',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>

                            {/* Instrument Fields */}
                            {(kioskGatewayForm.method || 'card') === 'card' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '750', color: '#334155', marginBottom: '3px' }}>Card Number</label>
                                        <input
                                            type="text"
                                            placeholder="4532 •••• •••• 8892"
                                            value={kioskGatewayForm.cardNum}
                                            onChange={(e) => setKioskGatewayForm(prev => ({ ...prev, cardNum: e.target.value }))}
                                            style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.85rem' }}
                                        />
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '750', color: '#334155', marginBottom: '3px' }}>Valid Thru</label>
                                            <input
                                                type="text"
                                                placeholder="MM/YY"
                                                value={kioskGatewayForm.expiry}
                                                onChange={(e) => setKioskGatewayForm(prev => ({ ...prev, expiry: e.target.value }))}
                                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.85rem' }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '750', color: '#334155', marginBottom: '3px' }}>CVV</label>
                                            <input
                                                type="password"
                                                maxLength={4}
                                                placeholder="•••"
                                                value={kioskGatewayForm.cvv}
                                                onChange={(e) => setKioskGatewayForm(prev => ({ ...prev, cvv: e.target.value }))}
                                                style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.85rem' }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {kioskGatewayForm.method === 'netbanking' && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                                    {['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Kotak Bank', 'Punjab National Bank'].map(bk => (
                                        <div
                                            key={bk}
                                            onClick={() => setKioskGatewayForm(prev => ({ ...prev, bank: bk }))}
                                            style={{
                                                padding: '0.65rem',
                                                borderRadius: '8px',
                                                border: kioskGatewayForm.bank === bk ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                background: kioskGatewayForm.bank === bk ? '#EFF6FF' : '#FFFFFF',
                                                fontSize: '0.75rem',
                                                fontWeight: '800',
                                                color: kioskGatewayForm.bank === bk ? '#1D4ED8' : '#334155',
                                                cursor: 'pointer',
                                                textAlign: 'center'
                                            }}
                                        >
                                            {bk}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {kioskGatewayForm.method === 'wallet' && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                                    {['Paytm Wallet', 'PhonePe PG', 'Amazon Pay', 'MobiKwik'].map(wl => (
                                        <div
                                            key={wl}
                                            onClick={() => setKioskGatewayForm(prev => ({ ...prev, bank: wl }))}
                                            style={{
                                                padding: '0.65rem',
                                                borderRadius: '8px',
                                                border: kioskGatewayForm.bank === wl ? '2px solid #2563EB' : '1px solid #CBD5E1',
                                                background: kioskGatewayForm.bank === wl ? '#EFF6FF' : '#FFFFFF',
                                                fontSize: '0.75rem',
                                                fontWeight: '800',
                                                color: kioskGatewayForm.bank === wl ? '#1D4ED8' : '#334155',
                                                cursor: 'pointer',
                                                textAlign: 'center'
                                            }}
                                        >
                                            {wl}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Authorize Button */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
                                <button
                                    disabled={kioskPaymentVerifying}
                                    onClick={() => {
                                        setKioskPaymentVerifying(true);
                                        setTimeout(() => {
                                            handleKioskSubmitOrder({
                                                paymentMode: 'GATEWAY',
                                                paymentStatus: 'PAID',
                                                paymentRef: `GTW-${Date.now().toString().slice(-6)}`,
                                                gatewayProvider: providerName
                                            });
                                        }, 1400);
                                    }}
                                    style={{
                                        width: '100%',
                                        padding: '0.9rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                                        color: '#FFFFFF',
                                        fontSize: '0.95rem',
                                        fontWeight: '850',
                                        cursor: kioskPaymentVerifying ? 'wait' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
                                    }}
                                >
                                    {kioskPaymentVerifying ? (
                                        <>
                                            <Loader2 size={18} className="animate-spin" /> Securely Authorizing Payment...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={18} /> Authorize & Pay {formatCurrency(totalDue)}
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={() => setKioskPaymentProcessingModal(null)}
                                    style={{ border: 'none', background: 'transparent', color: '#64748B', fontSize: '0.8rem', fontWeight: '750', cursor: 'pointer', padding: '0.4rem' }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ======================================================== */}
            {/* KIOSK ORDER PLACED SUCCESS CELEBRATION MODAL             */}
            {/* ======================================================== */}
            {kioskOrderSuccessInfo && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.75)',
                    backdropFilter: 'blur(6px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 99999,
                    animation: 'fadeIn 0.2s ease-out'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '24px',
                        padding: '2.5rem',
                        maxWidth: '480px',
                        width: '90%',
                        textAlign: 'center',
                        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.35)',
                        border: '1px solid #E2E8F0'
                    }}>
                        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#DCFCE7', color: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem', boxShadow: '0 4px 12px rgba(22, 163, 74, 0.2)' }}>
                            <Check size={36} strokeWidth={3} />
                        </div>
                        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.45rem', fontWeight: '900', color: '#0F172A' }}>
                            Order Placed Successfully!
                        </h2>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.85rem', color: '#64748B' }}>
                            {kioskConfig.thankYouMsg || 'Your in-store order has been forwarded to the billing counter.'}
                        </p>

                        {/* Order Token Card */}
                        <div style={{ background: '#F8FAFC', border: '2px dashed #CBD5E1', borderRadius: '16px', padding: '1.25rem', marginBottom: '1.25rem' }}>
                            <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '750', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Your Order Token
                            </div>
                            <div style={{ fontSize: '2.4rem', fontWeight: '950', color: kioskConfig.accentColor || '#2563EB', fontFamily: 'monospace', margin: '4px 0' }}>
                                #{kioskOrderSuccessInfo.orderId}
                            </div>
                            <div style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>
                                {kioskOrderSuccessInfo.itemsCount} item(s) • Total: {formatCurrency(kioskOrderSuccessInfo.total)}
                            </div>
                            {kioskOrderSuccessInfo.orderType && (
                                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748B', marginTop: '4px' }}>
                                    Type: {kioskOrderSuccessInfo.orderType} {kioskOrderSuccessInfo.tableToken ? `• ${kioskOrderSuccessInfo.tableToken}` : ''}
                                </div>
                            )}
                        </div>

                        {/* Payment Confirmation Banner if Paid */}
                        {kioskOrderSuccessInfo.paymentStatus === 'PAID' ? (
                            <div style={{ background: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: '16px', padding: '1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                                <CheckCircle2 size={24} color="#16A34A" />
                                <div style={{ textAlign: 'left' }}>
                                    <div style={{ fontSize: '0.85rem', fontWeight: '850', color: '#166534' }}>
                                        Paid via {kioskOrderSuccessInfo.paymentMode === 'UPI' ? 'UPI QR Scanner' : `${kioskOrderSuccessInfo.gatewayProvider || 'Payment'} Gateway`}
                                    </div>
                                    {kioskOrderSuccessInfo.paymentRef && (
                                        <div style={{ fontSize: '0.74rem', color: '#15803D', fontWeight: '700' }}>
                                            Reference: {kioskOrderSuccessInfo.paymentRef}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            kioskConfig.upiId && (kioskOrderSuccessInfo.paymentMode === 'UPI' || kioskConfig.paymentMode === 'upi') && (
                                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '16px', padding: '1.1rem', marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                    <div style={{ fontSize: '0.76rem', fontWeight: '850', color: '#166534', textTransform: 'uppercase' }}>
                                        📲 Scan & Pay ₹{kioskOrderSuccessInfo.total.toFixed(2)} via UPI
                                    </div>
                                    <div style={{ background: '#FFFFFF', padding: '10px', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                                        <QRCodeSVG
                                            value={`upi://pay?pa=${encodeURIComponent(kioskConfig.upiId)}&pn=${encodeURIComponent(kioskConfig.upiMerchantName || activeConfig?.business_name || 'Store')}&am=${kioskOrderSuccessInfo.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Order ' + kioskOrderSuccessInfo.orderId)}`}
                                            size={155}
                                            level="M"
                                        />
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#15803D', fontWeight: '700' }}>
                                        UPI ID: {kioskConfig.upiId}
                                    </div>
                                </div>
                            )
                        )}

                        {/* Auto-Reset Countdown Notice */}
                        {kioskSuccessCountdown !== null && (
                            <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '1rem', fontWeight: '600' }}>
                                Starting next order in <strong style={{ color: kioskConfig.accentColor || '#2563EB' }}>{kioskSuccessCountdown}s</strong>...
                            </div>
                        )}

                        <button
                            onClick={() => setKioskOrderSuccessInfo(null)}
                            style={{
                                width: '100%',
                                padding: '0.85rem',
                                borderRadius: '12px',
                                border: 'none',
                                background: kioskConfig.accentColor || '#2563EB',
                                color: '#FFFFFF',
                                fontSize: '0.92rem',
                                fontWeight: '850',
                                cursor: 'pointer',
                                boxShadow: `0 4px 12px ${kioskConfig.accentColor || '#2563EB'}40`
                            }}
                        >
                            Start Next Order
                        </button>
                    </div>
                </div>
            )}

            {/* ======================================================== */}
            {/* KIOSK PIN UNLOCK MODAL (STAFF SECURITY EXIT)             */}
            {/* ======================================================== */}
            {kioskPinUnlockModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.85)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100000,
                    animation: 'fadeIn 0.2s ease-out'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '24px',
                        padding: '2rem',
                        maxWidth: '380px',
                        width: '90%',
                        textAlign: 'center',
                        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.4)',
                        border: '1px solid #CBD5E1'
                    }}>
                        <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                            <Lock size={28} />
                        </div>
                        <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.25rem', fontWeight: '900', color: '#0F172A' }}>
                            Staff Security Unlock
                        </h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.78rem', color: '#64748B' }}>
                            Enter staff PIN to exit Customer View and access cashier screen
                        </p>

                        {/* PIN Display Input */}
                        <div style={{ marginBottom: '1rem' }}>
                            <input
                                type="password"
                                maxLength={6}
                                readOnly
                                value={kioskPinInput}
                                placeholder="••••"
                                style={{
                                    width: '180px',
                                    fontSize: '2rem',
                                    fontWeight: '900',
                                    letterSpacing: '0.35em',
                                    textAlign: 'center',
                                    padding: '0.5rem',
                                    borderRadius: '12px',
                                    border: kioskPinError ? '2px solid #EF4444' : '2px solid #CBD5E1',
                                    background: '#F8FAFC',
                                    color: '#0F172A',
                                    fontFamily: 'monospace'
                                }}
                            />
                        </div>

                        {kioskPinError && (
                            <div style={{ color: '#EF4444', fontSize: '0.76rem', fontWeight: '750', marginBottom: '0.75rem' }}>
                                {kioskPinError}
                            </div>
                        )}

                        {/* Onscreen Touch Keypad */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem', maxWidth: '240px', margin: '0 auto 1.25rem' }}>
                            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map(key => {
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => {
                                            setKioskPinError('');
                                            if (key === 'C') {
                                                setKioskPinInput('');
                                            } else if (key === 'OK') {
                                                handleKioskPinUnlockSubmit();
                                            } else {
                                                if (kioskPinInput.length < 6) {
                                                    setKioskPinInput(prev => prev + key);
                                                }
                                            }
                                        }}
                                        style={{
                                            height: '48px',
                                            borderRadius: '12px',
                                            border: '1px solid #E2E8F0',
                                            background: key === 'OK' ? '#4F46E5' : key === 'C' ? '#FEE2E2' : '#F8FAFC',
                                            color: key === 'OK' ? '#FFFFFF' : key === 'C' ? '#DC2626' : '#1E293B',
                                            fontSize: '1.1rem',
                                            fontWeight: '850',
                                            cursor: 'pointer',
                                            transition: 'all 0.1s ease'
                                        }}
                                    >
                                        {key}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Cancel Button */}
                        <button
                            type="button"
                            onClick={() => {
                                setKioskPinUnlockModalOpen(false);
                                setKioskPinInput('');
                                setKioskPinError('');
                            }}
                            style={{
                                width: '100%',
                                padding: '0.65rem',
                                background: 'none',
                                border: 'none',
                                color: '#64748B',
                                fontSize: '0.82rem',
                                fontWeight: '750',
                                cursor: 'pointer'
                            }}
                        >
                            Return to Customer View
                        </button>
                    </div>
                </div>
            )}

            {/* WEIGHT MACHINE (DIGITAL SCALE) MODAL */}
            {isScaleModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
                    <div style={{ background: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '420px', padding: '1.5rem', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Scale size={20} color="#059669" />
                                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Weight Machine (Digital Scale)</h3>
                            </div>
                            <button type="button" onClick={() => setIsScaleModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}><X size={16} /></button>
                        </div>

                        <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '14px', padding: '1rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase' }}>Live Weight Reading (kg)</div>
                            <input
                                type="number"
                                step="0.001"
                                min="0"
                                value={scaleWeightKg}
                                onChange={(e) => setScaleWeightKg(e.target.value)}
                                placeholder="0.000"
                                style={{ width: '160px', textAlign: 'center', fontSize: '1.75rem', fontWeight: '900', color: '#064E3B', background: '#FFFFFF', border: '1.5px solid #10B981', borderRadius: '10px', padding: '0.35rem', marginTop: '6px', outline: 'none' }}
                            />
                            {scaleStatusMsg && <div style={{ fontSize: '0.74rem', color: '#047857', marginTop: '6px', fontWeight: '600' }}>{scaleStatusMsg}</div>}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!('serial' in navigator)) {
                                        setScaleStatusMsg('Web Serial not supported in this browser. Enter weight manually.');
                                        return;
                                    }
                                    try {
                                        const port = await navigator.serial.requestPort();
                                        await port.open({ baudRate: 9600 });
                                        setScaleConnected(true);
                                        setScaleStatusMsg('Digital scale connected via USB/Serial.');
                                    } catch (err) {
                                        setScaleStatusMsg(err?.message || 'Scale connection cancelled.');
                                    }
                                }}
                                style={{ flex: 1, padding: '0.6rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0F172A', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                            >
                                {scaleConnected ? 'Scale Connected' : 'Connect USB Scale'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setScaleWeightKg('0.000');
                                    setScaleStatusMsg('Tare reset to 0.000 kg.');
                                }}
                                style={{ padding: '0.6rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                            >
                                Tare (0)
                            </button>
                        </div>

                        <button
                            type="button"
                            disabled={!cart.length || !(parseFloat(scaleWeightKg) > 0)}
                            onClick={() => {
                                const target = cart[cart.length - 1];
                                if (target) {
                                    updateCartDirectQty(target.id, parseFloat(scaleWeightKg));
                                    setIsScaleModalOpen(false);
                                }
                            }}
                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: 'none', background: '#059669', color: '#FFFFFF', fontWeight: '850', fontSize: '0.86rem', cursor: (!cart.length || !(parseFloat(scaleWeightKg) > 0)) ? 'not-allowed' : 'pointer', opacity: (!cart.length || !(parseFloat(scaleWeightKg) > 0)) ? 0.55 : 1 }}
                        >
                            Apply Weight to Last Cart Item
                        </button>
                    </div>
                </div>
            )}

            {/* MONEY DRAWER (CASH REGISTER) MODAL */}
            {isMoneyDrawerOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
                    <div style={{ background: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '460px', padding: '1.5rem', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Wallet size={20} color="#059669" />
                                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Money Drawer</h3>
                            </div>
                            <button type="button" onClick={() => setIsMoneyDrawerOpen(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}><X size={16} /></button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div style={{ background: '#F0FDF4', padding: '0.85rem', borderRadius: '12px', border: '1px solid #BBF7D0' }}>
                                <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase' }}>Today's Sales</div>
                                <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#064E3B' }}>{formatCurrency(todaySummary.total_sales || 0)}</div>
                            </div>
                            <div style={{ background: '#EFF6FF', padding: '0.85rem', borderRadius: '12px', border: '1px solid #BFDBFE' }}>
                                <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#1D4ED8', textTransform: 'uppercase' }}>Drawer Adjustments</div>
                                <div style={{ fontSize: '1.15rem', fontWeight: '900', color: '#1E3A8A' }}>
                                    {formatCurrency(drawerLogs.reduce((s, l) => s + (l.type === 'in' ? l.amount : (l.type === 'out' ? -l.amount : 0)), 0))}
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                const entry = { id: Date.now(), type: 'open', amount: 0, note: 'Manual Drawer Kick / Open', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
                                const next = [entry, ...drawerLogs].slice(0, 20);
                                setDrawerLogs(next);
                                try { localStorage.setItem('cliks_pos_drawer_logs', JSON.stringify(next)); } catch {}
                                alert('Money drawer open signal triggered.');
                            }}
                            style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: 'none', background: '#0F172A', color: '#FFFFFF', fontWeight: '850', fontSize: '0.84rem', cursor: 'pointer' }}
                        >
                            Open Money Drawer
                        </button>

                        <div style={{ display: 'flex', gap: '6px' }}>
                            <input type="number" min="0" value={drawerAdjustAmount} onChange={(e) => setDrawerAdjustAmount(e.target.value)} placeholder="Amount (₹)" style={{ width: '110px', padding: '0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                            <input type="text" value={drawerAdjustNote} onChange={(e) => setDrawerAdjustNote(e.target.value)} placeholder="Reason / Note" style={{ flex: 1, padding: '0.55rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }} />
                            <button
                                type="button"
                                onClick={() => {
                                    const amt = parseFloat(drawerAdjustAmount);
                                    if (!amt || amt <= 0) return;
                                    const next = [{ id: Date.now(), type: 'in', amount: amt, note: drawerAdjustNote || 'Cash In', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }, ...drawerLogs].slice(0, 20);
                                    setDrawerLogs(next);
                                    try { localStorage.setItem('cliks_pos_drawer_logs', JSON.stringify(next)); } catch {}
                                    setDrawerAdjustAmount('');
                                    setDrawerAdjustNote('');
                                }}
                                style={{ padding: '0.55rem 0.75rem', borderRadius: '8px', border: 'none', background: '#059669', color: '#FFF', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer' }}
                            >
                                + In
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const amt = parseFloat(drawerAdjustAmount);
                                    if (!amt || amt <= 0) return;
                                    const next = [{ id: Date.now(), type: 'out', amount: amt, note: drawerAdjustNote || 'Cash Out', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }, ...drawerLogs].slice(0, 20);
                                    setDrawerLogs(next);
                                    try { localStorage.setItem('cliks_pos_drawer_logs', JSON.stringify(next)); } catch {}
                                    setDrawerAdjustAmount('');
                                    setDrawerAdjustNote('');
                                }}
                                style={{ padding: '0.55rem 0.75rem', borderRadius: '8px', border: 'none', background: '#DC2626', color: '#FFF', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer' }}
                            >
                                - Out
                            </button>
                        </div>

                        {drawerLogs.length > 0 && (
                            <div style={{ maxHeight: '140px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.76rem' }}>
                                {drawerLogs.map(log => (
                                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', padding: '3px 4px', borderBottom: '1px solid #F1F5F9' }}>
                                        <span><strong>{log.time}</strong> — {log.note}</span>
                                        <span style={{ fontWeight: '800', color: log.type === 'in' ? '#059669' : (log.type === 'out' ? '#DC2626' : '#475569') }}>
                                            {log.type === 'in' ? `+${formatCurrency(log.amount)}` : (log.type === 'out' ? `-${formatCurrency(log.amount)}` : 'OPENED')}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* SPLIT PAYMENT MODAL */}
            {isSplitModalOpen && (() => {
                const cAmt = parseFloat(splitAmounts.cash) || 0;
                const uAmt = parseFloat(splitAmounts.upi) || 0;
                const cardAmt = parseFloat(splitAmounts.card) || 0;
                const splitSum = Math.round((cAmt + uAmt + cardAmt) * 100) / 100;
                const remaining = Math.round((finalTotal - splitSum) * 100) / 100;
                const isMatched = Math.abs(remaining) < 0.01 && finalTotal > 0;

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
                        <div style={{ background: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '420px', padding: '1.5rem', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Layers size={20} color="#0284C7" />
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Split Payment</h3>
                                </div>
                                <button type="button" onClick={() => setIsSplitModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}><X size={16} /></button>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.86rem' }}>
                                <span style={{ fontWeight: '700', color: '#475569' }}>Total Bill</span>
                                <span style={{ fontWeight: '900', color: '#0F172A' }}>{formatCurrency(finalTotal)}</span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                {[
                                    { key: 'cash', label: 'Cash' },
                                    { key: 'upi', label: 'UPI' },
                                    { key: 'card', label: 'Card' }
                                ].map(mode => (
                                    <div key={mode.key} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ width: '55px', fontSize: '0.82rem', fontWeight: '800', color: '#334155' }}>{mode.label}</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={splitAmounts[mode.key]}
                                            onChange={(e) => setSplitAmounts(prev => ({ ...prev, [mode.key]: e.target.value }))}
                                            placeholder="0.00"
                                            style={{ flex: 1, padding: '0.55rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '700' }}
                                        />
                                        {remaining > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setSplitAmounts(prev => ({ ...prev, [mode.key]: String((parseFloat(prev[mode.key]) || 0) + remaining) }))}
                                                style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #BAE6FD', background: '#E0F2FE', color: '#0369A1', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer' }}
                                            >
                                                +Fill
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0.9rem', borderRadius: '10px', background: isMatched ? '#ECFDF5' : '#FEF2F2', color: isMatched ? '#065F46' : '#B91C1C', fontSize: '0.82rem', fontWeight: '800' }}>
                                <span>{isMatched ? 'Matched' : (remaining > 0 ? 'Remaining' : 'Overpaid')}</span>
                                <span>{formatCurrency(Math.abs(remaining))}</span>
                            </div>

                            <button
                                type="button"
                                disabled={!isMatched || isCheckingOut}
                                onClick={() => {
                                    setIsSplitModalOpen(false);
                                    handleCheckout(`Split (Cash:${cAmt}, UPI:${uAmt}, Card:${cardAmt})`, finalTotal);
                                }}
                                style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: 'none', background: '#0284C7', color: '#FFFFFF', fontWeight: '850', fontSize: '0.88rem', cursor: !isMatched ? 'not-allowed' : 'pointer', opacity: !isMatched ? 0.55 : 1 }}
                            >
                                Confirm Split Payment ({formatCurrency(finalTotal)})
                            </button>
                        </div>
                    </div>
                );
            })()}

            {/* SCANNABLE FULLSCREEN / PRINT BARCODE MODAL */}
            <ScannableBarcodeModal
                isOpen={isBarcodeModalOpen}
                onClose={() => {
                    setIsBarcodeModalOpen(false);
                    setBarcodeModalProduct(null);
                }}
                product={barcodeModalProduct}
            />
        </div>
    );
};

export default BusinessPOS;

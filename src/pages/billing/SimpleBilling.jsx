import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
    Plus, 
    Minus,
    Trash2, 
    User, 
    CheckCircle2, 
    Receipt, 
    ArrowRight,
    ShoppingBag,
    Search,
    Printer,
    Share2,
    Check,
    Sparkles,
    CreditCard,
    Banknote,
    QrCode,
    RefreshCw,
    Clock,
    X,
    ChevronDown,
    Tag,
    FileText,
    Scale,
    Lock,
    Camera,
    Barcode,
    RotateCcw,
    PauseCircle,
    Play
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import BillingRecords from './BillingRecords';
import { productsService } from '../../services/productsService';
import { customerService } from '../../services/customerService';
import { billingService } from '../../services/billingService';
import { useBranch, useAuth } from '../../context';
import { isProductWeighted, checkIsMainBranch, QUICK_WEIGHT_PRESETS } from '../../utils/weightBillingHelper';
import { playPosBeep, parseBarcodeOrQr, findProductByBarcodeOrQr } from '../../utils/barcodeScannerHelper';
import CameraBarcodeScannerModal from '../../components/pos/CameraBarcodeScannerModal';

export const LOCAL_STORAGE_KEY = 'cliks_billing_records_v1';
export const SIMPLE_HELD_CARTS_KEY = 'cliks_simple_held_carts_v1';

// Strict field restriction limits for billing
export const MAX_BILLING_RATE = 99999999;       // ₹9,99,99,999 (~10 Crores maximum rate)
export const MAX_BILLING_QUANTITY = 99999;     // 99,999 units maximum quantity

export const getSavedBillingRecords = () => {
    try {
        const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.error('Failed to load billing records', e);
        return [];
    }
};

export const saveBillingRecord = (newRecord) => {
    try {
        const existing = getSavedBillingRecords();
        const updated = [newRecord, ...existing];
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
        return updated;
    } catch (e) {
        console.error('Failed to save billing record', e);
        return [];
    }
};

export const getSavedHeldCarts = () => {
    return [];
};

export const saveHeldCartsToStorage = () => {};

const createEmptyProduct = () => ({
    id: Date.now() + Math.random().toString(36).substring(2, 9),
    name: '',
    rate: '',
    quantity: '',
    isCustom: true
});

const generateBillNumber = () => {
    const timestamp = Date.now().toString().slice(-6);
    return `BILL-${timestamp}`;
};

const PAYMENT_MODES = [
    { id: 'Cash', label: 'Cash', icon: Banknote, color: '#16A34A', bg: '#DCFCE7' },
    { id: 'UPI', label: 'UPI / QR', icon: QrCode, color: '#0284C7', bg: '#E0F2FE' },
    { id: 'Card', label: 'Card', icon: CreditCard, color: '#7C3AED', bg: '#EDE9FE' },
    { id: 'Credit', label: 'Pay Later', icon: Clock, color: '#D97706', bg: '#FEF3C7' }
];

const SimpleBilling = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { selectedBranch } = useBranch();
    const { user } = useAuth();
    const isMainBranch = useMemo(() => {
        return checkIsMainBranch(user, selectedBranch);
    }, [user, selectedBranch]);

    const [activeTab, setActiveTab] = useState('create'); // 'create' | 'records'
    const [billingOrder, setBillingOrder] = useState(generateBillNumber);
    const [customerName, setCustomerName] = useState('Walk-in Customer');
    const [customerPhone, setCustomerPhone] = useState('');
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [products, setProducts] = useState([]);
    const [pastRecordsCount, setPastRecordsCount] = useState(() => getSavedBillingRecords().length);

    // Hold Cart & Toast Notifications (Backend Database-backed)
    const [heldCarts, setHeldCarts] = useState([]);
    const [isHeldCartsModalOpen, setIsHeldCartsModalOpen] = useState(false);
    const [toastMsg, setToastMsg] = useState(null);

    const showToast = (msg, duration = 3500) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(null), duration);
    };

    // Camera & Hardware Barcode Scanner State
    const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
    const [lastScannedItem, setLastScannedItem] = useState(null);
    const [scanNotification, setScanNotification] = useState(null);
    
    // Existing catalog items & customers
    const [catalogProducts, setCatalogProducts] = useState([]);
    const [catalogTotalCount, setCatalogTotalCount] = useState(0);
    const [catalogCustomers, setCatalogCustomers] = useState([]);
    const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
    
    // Quick search state
    const [productSearch, setProductSearch] = useState('');
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const searchDropdownRef = useRef(null);
    const customerDropdownRef = useRef(null);

    // Bill completion & Receipt preview modal
    const [submittedRecord, setSubmittedRecord] = useState(null);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [highlightedRowId, setHighlightedRowId] = useState(null);

    // Load existing catalog products & customers on mount
    useEffect(() => {
        let isMounted = true;
        const loadCatalog = async () => {
            setIsLoadingCatalog(true);
            try {
                const [prodPageRes, custs] = await Promise.all([
                    productsService.getProductsPaginated({ limit: 500 }).catch(() => ({ products: [], total: 0 })),
                    customerService.getCustomers().catch(() => [])
                ]);

                if (isMounted) {
                    const cleanProds = Array.isArray(prodPageRes?.products) ? prodPageRes.products : [];
                    const cleanCusts = Array.isArray(custs) ? custs : [];
                    setCatalogProducts(cleanProds);
                    setCatalogTotalCount(Number(prodPageRes?.total ?? cleanProds.length) || 0);
                    setCatalogCustomers(cleanCusts);
                }
            } catch (err) {
                console.warn('Could not load products/customers catalog:', err);
            } finally {
                if (isMounted) setIsLoadingCatalog(false);
            }
        };

        loadCatalog();
        return () => { isMounted = false; };
    }, []);

    // Automatic cross-device sync for Past Records (Syncs macOS <-> Windows via Backend Database)
    useEffect(() => {
        let isMounted = true;
        const syncPastRecords = async () => {
            try {
                const [backendRecords, localRecords] = await Promise.all([
                    billingService.getSimpleRecords().catch(() => []),
                    Promise.resolve(getSavedBillingRecords())
                ]);

                if (!isMounted) return;

                const backendList = Array.isArray(backendRecords) ? backendRecords : [];
                const localList = Array.isArray(localRecords) ? localRecords : [];

                // 1. Upload any local records missing from the backend database (e.g. from macOS)
                const backendIdSet = new Set(backendList.map(r => String(r.id || r.billingOrder)));
                const missingOnBackend = localList.filter(r => r && r.id && !backendIdSet.has(String(r.id)));

                if (missingOnBackend.length > 0) {
                    for (const rec of missingOnBackend) {
                        await billingService.saveSimpleRecord(rec).catch(() => {});
                    }
                }

                // 2. Combine backend records and local records to form a unified unique list
                const combinedMap = new Map();
                backendList.forEach(r => {
                    if (r && r.id) combinedMap.set(String(r.id), r);
                });
                localList.forEach(r => {
                    if (r && r.id && !combinedMap.has(String(r.id))) {
                        combinedMap.set(String(r.id), r);
                    }
                });

                const unifiedRecords = Array.from(combinedMap.values());
                unifiedRecords.sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));

                // Save back to localStorage so this browser is also fully up to date
                try {
                    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(unifiedRecords));
                } catch (e) {}

                if (isMounted) {
                    setPastRecordsCount(unifiedRecords.length);
                }
            } catch (err) {
                console.warn('Cross-device billing records sync warning:', err);
                if (isMounted) {
                    setPastRecordsCount(getSavedBillingRecords().length);
                }
            }
        };

        syncPastRecords();
        return () => { isMounted = false; };
    }, []);

    // Load held carts and active cart session from backend database on mount
    useEffect(() => {
        let isMounted = true;
        const loadBackendData = async () => {
            try {
                const [backendHeldCarts, draftCart] = await Promise.all([
                    billingService.getSimpleHeldCarts().catch(() => []),
                    billingService.getSimpleCartSession().catch(() => null)
                ]);

                if (!isMounted) return;

                if (Array.isArray(backendHeldCarts)) {
                    setHeldCarts(backendHeldCarts);
                }

                if (draftCart && Array.isArray(draftCart.products) && draftCart.products.length > 0) {
                    // Only restore draft products if they have actual names entered
                    const validDraftProds = draftCart.products.filter(p => p && p.name && p.name.trim() !== '');
                    if (validDraftProds.length > 0) {
                        setProducts(validDraftProds);
                        if (draftCart.billingOrder) setBillingOrder(draftCart.billingOrder);
                        if (draftCart.customerName) setCustomerName(draftCart.customerName);
                        if (draftCart.customerPhone) setCustomerPhone(draftCart.customerPhone);
                        if (draftCart.paymentMode) setPaymentMode(draftCart.paymentMode);
                    }
                }
            } catch (err) {
                console.warn('Failed to load simple billing session data from backend:', err);
            }
        };

        loadBackendData();
        return () => { isMounted = false; };
    }, []);

    // Auto-save active draft cart session to backend database (so nothing is lost if user refreshes or navigates)
    const isCartInitialized = useRef(false);
    useEffect(() => {
        if (!isCartInitialized.current) {
            isCartInitialized.current = true;
            return;
        }

        const timer = setTimeout(() => {
            const valid = products.filter(p => p.name && p.name.trim() !== '');
            if (valid.length > 0) {
                billingService.saveSimpleCartSession({
                    billingOrder,
                    customerName,
                    customerPhone,
                    paymentMode,
                    products
                }).catch(() => {});
            } else {
                billingService.clearSimpleCartSession().catch(() => {});
            }
        }, 600);

        return () => clearTimeout(timer);
    }, [products, customerName, customerPhone, paymentMode, billingOrder]);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target)) {
                setIsSearchFocused(false);
            }
            if (customerDropdownRef.current && !customerDropdownRef.current.contains(e.target)) {
                setShowCustomerDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Filtered catalog products for instant search
    const filteredCatalog = useMemo(() => {
        if (!productSearch.trim()) return catalogProducts.slice(0, 8);
        const term = productSearch.toLowerCase();
        return catalogProducts.filter(p => {
            const attrText = Array.isArray(p.attributes)
                ? p.attributes.map(a => `${a.key || ''} ${a.value || ''}`).join(' ').toLowerCase()
                : (typeof p.attributes === 'string' ? p.attributes.toLowerCase() : '');
            return (
                p.name?.toLowerCase().includes(term) ||
                p.sku?.toLowerCase().includes(term) ||
                p.category?.toLowerCase().includes(term) ||
                attrText.includes(term)
            );
        }).slice(0, 8);
    }, [catalogProducts, productSearch]);

    // Quick pick popular / top products (first 6 items)
    const quickPickProducts = useMemo(() => {
        return catalogProducts.slice(0, 6);
    }, [catalogProducts]);

    // Calculate totals with safe bounds
    const calculateProductTotal = (rate, quantity) => {
        const r = parseFloat(rate) || 0;
        const q = parseFloat(quantity) || 0;
        const total = r * q;
        return (isFinite(total) && total >= 0 && total <= 999999999999) ? total : 0;
    };

    // Valid products that have an actual entered/selected product name
    const validProducts = useMemo(() => {
        return products.filter(item => item.name && item.name.trim() !== '');
    }, [products]);

    const totalQuantity = useMemo(() => {
        const sum = validProducts.reduce((acc, item) => acc + (parseFloat(item.quantity) || 0), 0);
        return isFinite(sum) ? sum : 0;
    }, [validProducts]);

    const grandTotal = useMemo(() => {
        const sum = validProducts.reduce((acc, item) => acc + calculateProductTotal(item.rate, item.quantity), 0);
        return isFinite(sum) ? sum : 0;
    }, [validProducts]);

    // Add product from existing catalog
    const handleSelectCatalogProduct = (prod, customWeight = null) => {
        const prodName = prod.name || 'Product';
        const prodPrice = parseFloat(prod.selling_price ?? prod.price ?? prod.rate ?? 0);
        const isWeighted = isProductWeighted(prod);
        const resolvedUnit = prod.unit || (isWeighted ? 'KG' : 'PCS');

        // Check if already in the bill
        const existingIdx = products.findIndex(p => p.name.trim().toLowerCase() === prodName.trim().toLowerCase());

        if (existingIdx !== -1) {
            // Increment existing item quantity or update weight
            const updated = [...products];
            const currentQty = parseFloat(updated[existingIdx].quantity) || 0;
            if (customWeight !== null && customWeight !== undefined && customWeight > 0) {
                updated[existingIdx].quantity = customWeight;
            } else {
                updated[existingIdx].quantity = isWeighted ? Math.round((currentQty + 0.25) * 1000) / 1000 : currentQty + 1;
            }
            setProducts(updated);
            
            // Highlight row temporarily
            setHighlightedRowId(updated[existingIdx].id);
            setTimeout(() => setHighlightedRowId(null), 1200);
        } else {
            // If the only row is empty, replace it
            const isSingleEmpty = products.length === 1 && !products[0].name.trim() && !products[0].rate;
            const newRow = {
                id: Date.now() + Math.random().toString(36).substring(2, 9),
                name: prodName,
                sku: prod.sku || '',
                category: prod.category || '',
                unit: resolvedUnit,
                rate: prodPrice || '',
                quantity: (customWeight !== null && customWeight !== undefined && customWeight > 0) ? customWeight : (isWeighted ? 1.000 : 1),
                is_weighted: isWeighted,
                isCustom: false
            };

            if (isSingleEmpty || products.length === 0) {
                setProducts([newRow]);
            } else {
                setProducts([...products, newRow]);
            }

            setHighlightedRowId(newRow.id);
            setTimeout(() => setHighlightedRowId(null), 1200);
        }

        setIsSearchFocused(false);
        setProductSearch('');
    };

    /**
     * Camera Barcode Scanner Scan Callback
     */
    const handleBarcodeScan = (scannedCode) => {
        if (!scannedCode) return;
        const { code, weight } = parseBarcodeOrQr(scannedCode);
        const matched = findProductByBarcodeOrQr(code, catalogProducts);

        if (matched) {
            handleSelectCatalogProduct(matched, weight);
            playPosBeep(isProductWeighted(matched) ? 'weight' : 'success');
            setLastScannedItem(matched);
            const pPrice = parseFloat(matched.selling_price ?? matched.price ?? matched.rate ?? 0);
            setScanNotification(`Scanned: ${matched.name} (₹${pPrice})`);
            setTimeout(() => setScanNotification(null), 2500);
        } else {
            playPosBeep('error');
            setScanNotification(`Barcode not found in inventory: ${scannedCode}`);
            setTimeout(() => setScanNotification(null), 3000);
        }
    };

    /**
     * Hardware Barcode Scanner Gun Listener for Simple Billing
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
                            const { code, weight } = parseBarcodeOrQr(scannedCode);
                            const matched = findProductByBarcodeOrQr(code, catalogProducts);
                            if (matched) {
                                e.preventDefault();
                                e.stopPropagation();
                                handleSelectCatalogProduct(matched, weight);
                                playPosBeep(isProductWeighted(matched) ? 'weight' : 'success');
                                setLastScannedItem(matched);
                                const pPrice = parseFloat(matched.selling_price ?? matched.price ?? matched.rate ?? 0);
                                setScanNotification(`Scanned: ${matched.name} (₹${pPrice})`);
                                setTimeout(() => setScanNotification(null), 2500);
                                if (isInputFocused && document.activeElement) {
                                    document.activeElement.value = '';
                                }
                            } else {
                                playPosBeep('error');
                                setScanNotification(`Barcode not found: ${scannedCode}`);
                                setTimeout(() => setScanNotification(null), 3000);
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
    }, [catalogProducts]);

    // Product row inputs with strict field restrictions and validation
    const handleProductChange = (index, field, value) => {
        const updated = [...products];
        const currentItem = updated[index];
        if (!currentItem) return;

        let processedValue = value;

        if (field === 'name' && currentItem.isCustom === false) {
            showToast('⚠️ Catalog product name cannot be edited. Use "+ Custom Item" for custom items.');
            return;
        }

        // Restriction: Quantity modifications require a valid product name first!
        if (field === 'quantity') {
            if (!currentItem.name || !currentItem.name.trim()) {
                showToast('⚠️ Please enter or select a product before changing quantity.');
                return;
            }

            if (value === '') {
                processedValue = '';
            } else {
                let num = parseFloat(value);
                if (isNaN(num) || num <= 0) {
                    num = currentItem.is_weighted ? 0.001 : 1;
                }
                if (num > MAX_BILLING_QUANTITY) {
                    num = MAX_BILLING_QUANTITY;
                    showToast(`⚠️ Maximum quantity limit is ${MAX_BILLING_QUANTITY.toLocaleString('en-IN')}.`);
                }
                processedValue = num;
            }
        }

        // Restriction: Rate field restrictions (non-negative, max ₹9,99,99,999, max 2 decimal places)
        if (field === 'rate') {
            if (value === '') {
                processedValue = '';
            } else {
                let num = parseFloat(value);
                if (isNaN(num) || num < 0) {
                    num = 0;
                }
                if (num > MAX_BILLING_RATE) {
                    num = MAX_BILLING_RATE;
                    showToast(`⚠️ Maximum price limit is ₹${MAX_BILLING_RATE.toLocaleString('en-IN')}.`);
                }

                // Restrict to max 2 decimal places
                if (typeof value === 'string' && value.includes('.')) {
                    const [intPart, decPart] = value.split('.');
                    processedValue = decPart.length > 2 ? `${intPart}.${decPart.slice(0, 2)}` : value;
                } else {
                    processedValue = num;
                }
            }
        }

        const nextItem = { ...currentItem, [field]: processedValue };

        // Auto-detect loose weighted commodity if user types e.g. Dhal, Rice, Sugar in custom row
        if (field === 'name') {
            const detectedWeighted = isProductWeighted({ name: value, unit: currentItem.unit });
            const isNowWeighted = detectedWeighted || currentItem.is_weighted;
            if (detectedWeighted && !currentItem.is_weighted) {
                nextItem.is_weighted = true;
                if (!nextItem.unit || nextItem.unit === 'PCS') {
                    nextItem.unit = 'KG';
                }
            }

            // Always default quantity/weight to 1 (or 1.000) as soon as product name is entered!
            if (value && value.trim()) {
                if (!currentItem.quantity || currentItem.quantity === '' || currentItem.quantity === 0) {
                    nextItem.quantity = isNowWeighted ? 1.000 : 1;
                }
            } else {
                nextItem.quantity = '';
            }
        }

        updated[index] = nextItem;
        setProducts(updated);
    };

    // Quantity Stepper with strict product workflow check and max limit
    const handleQuantityChange = (index, delta) => {
        const updated = [...products];
        const currentItem = updated[index];
        if (!currentItem) return;

        // Restriction: Cannot increase/decrease quantity without entering a product first!
        if (!currentItem.name || !currentItem.name.trim()) {
            showToast('⚠️ Please enter or select a product before changing quantity.');
            return;
        }

        const currentQty = parseFloat(currentItem.quantity) || 1;
        let newQty = currentQty + delta;
        if (newQty < 1) newQty = 1;
        if (newQty > MAX_BILLING_QUANTITY) {
            newQty = MAX_BILLING_QUANTITY;
            showToast(`⚠️ Maximum quantity limit is ${MAX_BILLING_QUANTITY.toLocaleString('en-IN')}.`);
        }

        updated[index] = { ...currentItem, quantity: newQty };
        setProducts(updated);
    };

    const handleAddEmptyRow = () => {
        setProducts([...products, createEmptyProduct()]);
    };

    const handleRemoveProduct = (index) => {
        setProducts(products.filter((_, i) => i !== index));
    };

    const handleResetBill = async (skipConfirm = false) => {
        if (!skipConfirm && products.length > 0) {
            if (!(await window.confirm('Clear all items and reset current bill?'))) {
                return;
            }
        }
        setBillingOrder(generateBillNumber());
        setCustomerName('Walk-in Customer');
        setCustomerPhone('');
        setPaymentMode('Cash');
        setProducts([]);
        setIsSearchFocused(false);
        setProductSearch('');
    };

    const handleClearCart = async () => {
        if (products.length === 0) return;
        if (window.confirm('Are you sure you want to clear all items in the cart?')) {
            setProducts([]);
            setProductSearch('');
            try {
                await billingService.clearSimpleCartSession();
            } catch (err) {
                console.warn('Backend cart session clear warning:', err);
            }
            showToast('🗑️ Cart cleared.');
        }
    };

    // Re-Bill Loader (from BillingRecords)
    const handleLoadBillIntoBilling = (record) => {
        if (!record || !Array.isArray(record.products)) return;
        
        const newBillNumber = generateBillNumber();
        const freshProducts = record.products.map(p => ({
            id: Date.now() + Math.random().toString(36).substring(2, 9),
            name: p.name || '',
            sku: p.sku || '',
            rate: p.rate ?? '',
            quantity: p.quantity || 1,
            total: (parseFloat(p.rate) || 0) * (parseFloat(p.quantity) || 1),
            isCustom: p.isCustom ?? true,
            unit: p.unit || 'PCS'
        }));

        setBillingOrder(newBillNumber);
        setCustomerName(record.customerName || 'Walk-in Customer');
        setCustomerPhone(record.customerPhone || '');
        setPaymentMode(record.paymentMode || 'Cash');
        setProducts(freshProducts);
        setActiveTab('create');

        showToast(`✅ Bill #${record.id} loaded into billing! New #${newBillNumber} ready.`);
    };

    // Handle re-billing navigation state from router
    useEffect(() => {
        if (location.state?.reBillRecord) {
            handleLoadBillIntoBilling(location.state.reBillRecord);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    // Hold Cart action (Backend Database-backed)
    const handleHoldCart = async () => {
        const validProducts = products.filter(p => p.name && p.name.trim() !== '');
        if (validProducts.length === 0) {
            alert('Cannot hold an empty bill. Please add products first.');
            return;
        }

        const defaultLabel = customerName !== 'Walk-in Customer' ? `Bill - ${customerName}` : `Held Bill #${heldCarts.length + 1}`;
        const label = window.prompt('Assign a reference name or customer note for this held bill:', defaultLabel);
        if (label === null) return; // User cancelled prompt

        const newHeldEntry = {
            id: Date.now().toString(),
            label: label.trim() || defaultLabel,
            customerName: customerName.trim() || 'Walk-in Customer',
            customerPhone: customerPhone.trim(),
            paymentMode,
            billingOrder,
            products: [...products],
            totalQuantity,
            grandTotal,
            date: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            formattedDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
            createdAt: new Date().toISOString()
        };

        try {
            await billingService.saveSimpleHeldCart(newHeldEntry);
            await billingService.clearSimpleCartSession();
            setHeldCarts(prev => [newHeldEntry, ...prev.filter(c => c.id !== newHeldEntry.id)]);
            handleResetBill(true);
            showToast(`⏸️ Bill held for "${newHeldEntry.label}". Ready for next customer!`);
        } catch (err) {
            console.error('Failed to hold cart on backend:', err);
            setHeldCarts(prev => [newHeldEntry, ...prev.filter(c => c.id !== newHeldEntry.id)]);
            handleResetBill(true);
            showToast(`⏸️ Bill held for "${newHeldEntry.label}".`);
        }
    };

    // Restore held cart (Backend Database-backed)
    const handleRestoreHeldCart = async (heldItem) => {
        if (!heldItem) return;
        if (products.length > 0) {
            if (!window.confirm('Replace your current active bill items with this held bill?')) {
                return;
            }
        }

        const freshBillOrder = heldItem.billingOrder || generateBillNumber();
        setBillingOrder(freshBillOrder);
        setCustomerName(heldItem.customerName || 'Walk-in Customer');
        setCustomerPhone(heldItem.customerPhone || '');
        setPaymentMode(heldItem.paymentMode || 'Cash');
        setProducts(heldItem.products || []);

        try {
            await billingService.deleteSimpleHeldCart(heldItem.id);
            setHeldCarts(prev => prev.filter(c => c.id !== heldItem.id));
            await billingService.saveSimpleCartSession({
                billingOrder: freshBillOrder,
                customerName: heldItem.customerName,
                customerPhone: heldItem.customerPhone,
                paymentMode: heldItem.paymentMode,
                products: heldItem.products || []
            });
        } catch (err) {
            console.warn('Backend restore held cart warning:', err);
            setHeldCarts(prev => prev.filter(c => c.id !== heldItem.id));
        }

        setIsHeldCartsModalOpen(false);
        showToast(`▶️ Restored held bill for "${heldItem.label}"!`);
    };

    // Delete held cart (Backend Database-backed)
    const handleDeleteHeldCart = async (heldId, e) => {
        if (e) e.stopPropagation();
        if (await window.confirm('Delete this held bill permanently?')) {
            try {
                await billingService.deleteSimpleHeldCart(heldId);
                setHeldCarts(prev => prev.filter(c => c.id !== heldId));
                showToast('🗑️ Held bill deleted.');
            } catch (err) {
                console.warn('Backend delete held cart warning:', err);
                setHeldCarts(prev => prev.filter(c => c.id !== heldId));
            }
        }
    };

    // Clear all held carts (Backend Database-backed)
    const handleClearAllHeldCarts = async () => {
        if (heldCarts.length === 0) return;
        if (await window.confirm('Delete ALL held bills from the database permanently?')) {
            try {
                await billingService.clearSimpleHeldCarts();
                setHeldCarts([]);
                showToast('🗑️ All held bills cleared.');
            } catch (err) {
                console.warn('Backend clear held carts warning:', err);
                setHeldCarts([]);
            }
        }
    };

    // Submit Bill
    const handleSubmitBill = (e) => {
        if (e) e.preventDefault();

        const validProducts = products.filter(p => p.name && p.name.trim() !== '');
        if (validProducts.length === 0) {
            alert('Please add at least one product with a name.');
            return;
        }

        // Out-of-stock validation against catalogProducts
        for (const p of validProducts) {
            const q = parseFloat(p.quantity) || 1;
            const pNameLower = p.name.trim().toLowerCase();
            const pSkuLower = (p.sku || '').trim().toLowerCase();
            const matchedCatalog = catalogProducts.find(cp =>
                (p.id && cp.id && String(cp.id) === String(p.id)) ||
                (pSkuLower && cp.sku && String(cp.sku).trim().toLowerCase() === pSkuLower) ||
                (cp.name && String(cp.name).trim().toLowerCase() === pNameLower)
            );
            if (matchedCatalog) {
                const avail = parseFloat(matchedCatalog.quantity ?? matchedCatalog.stock);
                const isUnlimited = matchedCatalog.product_type === 'service' || matchedCatalog.isUnlimited || matchedCatalog.is_unlimited || (!isNaN(avail) && avail >= 999000);
                if (!isUnlimited && !isNaN(avail) && q > avail) {
                    alert(avail <= 0
                        ? `Out of Stock!\n\n"${p.name.trim()}" currently has 0 stock available.`
                        : `Insufficient Stock!\n\nRequested quantity (${q}) for "${p.name.trim()}" exceeds available stock (${avail}).`);
                    return;
                }
            }
        }

        const formattedProducts = validProducts.map(p => {
            const r = parseFloat(p.rate) || 0;
            const q = parseFloat(p.quantity) || 1;
            return {
                id: p.id,
                name: p.name.trim(),
                sku: p.sku || '',
                rate: r,
                quantity: q,
                total: r * q
            };
        });

        const currentOrderId = billingOrder.trim() || generateBillNumber();
        const existingSavedBills = getSavedBillingRecords();
        const isDuplicateBillNo = existingSavedBills.some(b =>
            String(b.id || b.billingOrder || '').trim().toLowerCase() === currentOrderId.toLowerCase()
        );
        if (isDuplicateBillNo) {
            alert(`Bill No "${currentOrderId}" already exists! Please enter a unique Bill No.`);
            return;
        }

        const newRecord = {
            id: currentOrderId,
            billingOrder: currentOrderId,
            customerName: customerName.trim() || 'Walk-in Customer',
            customerPhone: customerPhone.trim(),
            paymentMode,
            date: new Date().toISOString(),
            formattedDate: new Date().toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }),
            products: formattedProducts,
            totalQuantity,
            grandTotal
        };

        saveBillingRecord(newRecord);
        // Optimistically deduct stock in local catalogProducts so UI updates immediately
        setCatalogProducts(prev => prev.map(cp => {
            const billed = formattedProducts.find(fp =>
                (fp.id && cp.id && String(cp.id) === String(fp.id)) ||
                (fp.sku && cp.sku && String(cp.sku).trim().toLowerCase() === String(fp.sku).trim().toLowerCase()) ||
                (cp.name && String(cp.name).trim().toLowerCase() === fp.name.toLowerCase())
            );
            if (!billed) return cp;
            const curQty = parseFloat(cp.quantity ?? cp.stock);
            if (isNaN(curQty) || curQty >= 999000 || cp.product_type === 'service') return cp;
            const nextQty = Math.max(0, curQty - billed.quantity);
            return { ...cp, quantity: nextQty, stock: nextQty };
        }));
        billingService.saveSimpleRecord(newRecord).catch(() => {});
        billingService.clearSimpleCartSession().catch(() => {});
        setPastRecordsCount(prev => prev + 1);
        setSubmittedRecord(newRecord);
        setShowReceiptModal(true);

        // Reset inputs for next bill without confirmation popup
        handleResetBill(true);
    };

    const handlePrintReceipt = () => {
        const printContent = document.getElementById('printable-bill-receipt');
        if (!printContent) {
            window.print();
            return;
        }

        // Clean up old print frame if still hanging
        const oldFrame = document.getElementById('simple-billing-print-frame');
        if (oldFrame) {
            try { oldFrame.remove(); } catch (e) {}
        }

        const iframe = document.createElement('iframe');
        iframe.id = 'simple-billing-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        iframe.style.zIndex = '-9999';
        iframe.style.visibility = 'hidden';
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <meta charset="utf-8" />
                    <title>Bill #${submittedRecord?.id || 'Receipt'}</title>
                    <style>
                        @page {
                            size: 80mm auto;
                            margin: 3mm;
                        }
                        * {
                            box-sizing: border-box;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        html, body {
                            margin: 0;
                            padding: 8px;
                            background: #FFFFFF !important;
                            color: #000000 !important;
                            font-family: 'Courier New', Courier, monospace, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                            width: 100%;
                            max-width: 80mm;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                        }
                        th, td {
                            font-size: 11px;
                        }
                        h3, p, strong, span, div {
                            color: #000000 !important;
                        }
                        .no-print {
                            display: none !important;
                        }
                    </style>
                </head>
                <body>
                    ${printContent.innerHTML}
                </body>
            </html>
        `);
        iframeDoc.close();

        setTimeout(() => {
            try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            } catch (err) {
                console.error('Print iframe invocation error, falling back to window.print():', err);
                window.print();
            } finally {
                setTimeout(() => {
                    if (iframe.parentNode) {
                        iframe.parentNode.removeChild(iframe);
                    }
                }, 1500);
            }
        }, 350);
    };

    if (activeTab === 'records') {
        return (
            <BillingRecords 
                onNavigateToCreate={() => {
                    setPastRecordsCount(getSavedBillingRecords().length);
                    setActiveTab('create');
                }} 
                onLoadBillToCreate={handleLoadBillIntoBilling} 
            />
        );
    }

    return (
        <div style={{ padding: '1.75rem', maxWidth: '1240px', margin: '0 auto', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
            
            {/* Header with Navigation and Quick Switch */}
            <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                marginBottom: '1.75rem',
                flexWrap: 'wrap',
                gap: '1rem'
            }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1B6B3A', marginBottom: '0.2rem' }}>
                        <span style={{ 
                            background: '#DCFCE7', 
                            color: '#166534', 
                            padding: '3px 8px', 
                            borderRadius: '8px', 
                            fontSize: '0.72rem', 
                            fontWeight: 850, 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '4px' 
                        }}>
                            <Sparkles size={13} /> Quick Counter
                        </span>
                    </div>
                    <h1 style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0F172A', margin: 0, letterSpacing: '-0.025em' }}>
                        Simple Billing
                    </h1>
                    <p style={{ color: '#64748B', fontSize: '0.88rem', margin: '0.25rem 0 0 0' }}>
                        Quick-pick products, enter quantities, and generate customer receipts in seconds.
                    </p>
                </div>

                {/* Tab Switcher & Quick Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    {heldCarts.length > 0 && (
                        <button
                            id="btn-view-held-bills-top"
                            type="button"
                            onClick={() => setIsHeldCartsModalOpen(true)}
                            title="View and resume held carts"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: '#FEF3C7',
                                color: '#92400E',
                                border: '1px solid #FDE68A',
                                padding: '0.55rem 0.85rem',
                                borderRadius: '12px',
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                transition: 'all 0.15s'
                            }}
                        >
                            <PauseCircle size={14} /> Held Bills ({heldCarts.length})
                        </button>
                    )}

                    <button
                        id="btn-hold-cart-top"
                        type="button"
                        onClick={handleHoldCart}
                        disabled={products.length === 0}
                        title="Hold current cart to serve next customer"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: products.length > 0 ? '#F0FDF4' : '#F8FAFC',
                            color: products.length > 0 ? '#166534' : '#94A3B8',
                            border: products.length > 0 ? '1px solid #BBF7D0' : '1px solid #E2E8F0',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '12px',
                            fontSize: '0.8rem',
                            fontWeight: 750,
                            cursor: products.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: products.length === 0 ? 0.6 : 1,
                            transition: 'all 0.15s'
                        }}
                    >
                        <PauseCircle size={14} /> Hold Cart
                    </button>

                    <button
                        type="button"
                        onClick={handleClearCart}
                        disabled={products.length === 0}
                        title="Clear current bill"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: products.length > 0 ? '#FEE2E2' : '#F8FAFC',
                            color: products.length > 0 ? '#DC2626' : '#94A3B8',
                            border: products.length > 0 ? '1px solid #FECACA' : '1px solid #E2E8F0',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '12px',
                            fontSize: '0.8rem',
                            fontWeight: 750,
                            cursor: products.length === 0 ? 'not-allowed' : 'pointer',
                            opacity: products.length === 0 ? 0.6 : 1,
                            transition: 'all 0.15s'
                        }}
                    >
                        <RefreshCw size={14} /> Clear Cart
                    </button>

                    <button
                        id="btn-view-billing-records"
                        type="button"
                        onClick={() => setActiveTab('records')}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            background: '#FFFFFF',
                            color: '#1E293B',
                            border: '1px solid #CBD5E1',
                            padding: '0.55rem 1rem',
                            borderRadius: '12px',
                            fontSize: '0.82rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                            transition: 'all 0.15s'
                        }}
                        onMouseOver={(e) => { e.currentTarget.style.borderColor = '#1B6B3A'; e.currentTarget.style.color = '#1B6B3A'; }}
                        onMouseOut={(e) => { e.currentTarget.style.borderColor = '#CBD5E1'; e.currentTarget.style.color = '#1E293B'; }}
                    >
                        <Receipt size={16} />
                        <span>Past Records</span>
                        <span style={{ 
                            background: '#F1F5F9', 
                            color: '#475569', 
                            fontSize: '0.72rem', 
                            fontWeight: 850, 
                            padding: '1px 6px', 
                            borderRadius: '999px' 
                        }}>
                            {pastRecordsCount}
                        </span>
                        <ArrowRight size={14} style={{ color: '#94A3B8' }} />
                    </button>
                </div>
            </div>

            {/* Main Billing Canvas */}
            <form onSubmit={handleSubmitBill}>
                {/* 1. Customer & Bill Controls Card */}
                <div style={{
                    background: '#FFFFFF',
                    borderRadius: '18px',
                    border: '1px solid #E2E8F0',
                    padding: '1.25rem 1.5rem',
                    marginBottom: '1.25rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: '1.25rem',
                    alignItems: 'center'
                }}>
                    {/* Customer Name Picker (Optional) */}
                    <div style={{ position: 'relative' }} ref={customerDropdownRef}>
                        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 850, color: '#475569', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <User size={13} style={{ color: '#1B6B3A' }} /> Customer (Optional)
                            </span>
                            <span 
                                onClick={() => setCustomerName('Walk-in Customer')}
                                style={{ color: '#1B6B3A', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 800 }}
                            >
                                Default Walk-in
                            </span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                id="input-customer-name"
                                type="text"
                                placeholder="Customer Name (Optional, e.g. Walk-in Customer)"
                                value={customerName}
                                onChange={(e) => {
                                    setCustomerName(e.target.value);
                                    setShowCustomerDropdown(true);
                                }}
                                onFocus={() => setShowCustomerDropdown(true)}
                                style={{
                                    width: '100%',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '12px',
                                    border: '1.5px solid #CBD5E1',
                                    fontSize: '0.9rem',
                                    fontWeight: 700,
                                    color: '#0F172A',
                                    background: '#F8FAFC',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                            {catalogCustomers.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
                                    style={{
                                        position: 'absolute',
                                        right: '8px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'transparent',
                                        border: 'none',
                                        color: '#64748B',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <ChevronDown size={16} />
                                </button>
                            )}
                        </div>

                        {/* Dropdown for Existing Customers */}
                        {showCustomerDropdown && catalogCustomers.length > 0 && (
                            <div style={{
                                position: 'absolute',
                                top: '100%',
                                left: 0,
                                right: 0,
                                background: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                borderRadius: '12px',
                                marginTop: '4px',
                                maxHeight: '180px',
                                overflowY: 'auto',
                                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                                zIndex: 50
                            }}>
                                <div 
                                    onClick={() => {
                                        setCustomerName('Walk-in Customer');
                                        setCustomerPhone('');
                                        setShowCustomerDropdown(false);
                                    }}
                                    style={{
                                        padding: '0.55rem 0.85rem',
                                        cursor: 'pointer',
                                        fontSize: '0.85rem',
                                        fontWeight: 750,
                                        color: '#166534',
                                        background: '#F0FDF4',
                                        borderBottom: '1px solid #E2E8F0'
                                    }}
                                >
                                    👤 Walk-in Customer (General)
                                </div>
                                {catalogCustomers.map((cust, i) => {
                                    const cName = cust.name || cust.company_name || 'Customer';
                                    const cPhone = cust.phone || cust.mobile || '';
                                    return (
                                        <div
                                            key={cust.id || i}
                                            onClick={() => {
                                                setCustomerName(cName);
                                                if (cPhone) setCustomerPhone(cPhone);
                                                setShowCustomerDropdown(false);
                                            }}
                                            style={{
                                                padding: '0.55rem 0.85rem',
                                                cursor: 'pointer',
                                                fontSize: '0.85rem',
                                                borderBottom: '1px solid #F1F5F9',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center'
                                            }}
                                            onMouseOver={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                            onMouseOut={(e) => e.currentTarget.style.background = '#FFFFFF'}
                                        >
                                            <span style={{ fontWeight: 700, color: '#1E293B' }}>{cName}</span>
                                            {cPhone && <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{cPhone}</span>}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Bill Order Number */}
                    <div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', fontWeight: 850, color: '#475569', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                            <Receipt size={13} style={{ color: '#1B6B3A' }} /> Bill No.
                        </label>
                        <input
                            id="input-billing-order"
                            type="text"
                            value={billingOrder}
                            onChange={(e) => setBillingOrder(e.target.value)}
                            required
                            style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '12px',
                                border: '1.5px solid #CBD5E1',
                                fontSize: '0.9rem',
                                fontWeight: 800,
                                color: '#166534',
                                background: '#F0FDF4',
                                outline: 'none',
                                boxSizing: 'border-box'
                            }}
                        />
                    </div>

                    {/* Payment Mode Pills */}
                    <div>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 850, color: '#475569', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                            Payment Method
                        </label>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {PAYMENT_MODES.map(mode => {
                                const Icon = mode.icon;
                                const isSelected = paymentMode === mode.id;
                                return (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => setPaymentMode(mode.id)}
                                        style={{
                                            flex: 1,
                                            minWidth: '70px',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '5px',
                                            padding: '0.6rem 0.5rem',
                                            borderRadius: '10px',
                                            fontSize: '0.78rem',
                                            fontWeight: 800,
                                            border: isSelected ? `2px solid ${mode.color}` : '1px solid #E2E8F0',
                                            background: isSelected ? mode.bg : '#FFFFFF',
                                            color: isSelected ? mode.color : '#64748B',
                                            cursor: 'pointer',
                                            transition: 'all 0.15s'
                                        }}
                                    >
                                        <Icon size={14} />
                                        <span>{mode.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* 2. Modern Product Search, Barcode Scan & Quick-Pick Command Bar */}
                <div style={{
                    background: '#FFFFFF',
                    borderRadius: '18px',
                    border: '1px solid #E2E8F0',
                    padding: '1.25rem 1.5rem',
                    marginBottom: '1.25rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '10px',
                                background: '#DCFCE7',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#166534'
                            }}>
                                <ShoppingBag size={18} />
                            </div>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 850, color: '#1E293B' }}>
                                    Add Products & Scan
                                </h3>
                                <p style={{ margin: 0, fontSize: '0.74rem', color: '#64748B' }}>
                                    Search catalog, scan barcode/QR, or enter a custom item
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {catalogProducts.length > 0 && (
                                <span style={{ fontSize: '0.75rem', color: '#166534', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '3px 10px', borderRadius: '20px', fontWeight: 800 }}>
                                    {(catalogTotalCount || catalogProducts.length).toLocaleString()} items in catalog
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Integrated Action Bar: Search Input + Barcode Scanner Button + Custom Item Button */}
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {/* Search Input with Dropdown */}
                        <div style={{ flex: '1 1 320px', position: 'relative' }} ref={searchDropdownRef}>
                            <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input
                                type="text"
                                placeholder="🔍 Type product name, SKU or barcode to search & add..."
                                value={productSearch}
                                onChange={(e) => {
                                    setProductSearch(e.target.value);
                                    setIsSearchFocused(true);
                                }}
                                onFocus={() => setIsSearchFocused(true)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const code = productSearch.trim();
                                        if (code) {
                                            const { code: parsedCode, weight } = parseBarcodeOrQr(code);
                                            const matched = findProductByBarcodeOrQr(parsedCode, catalogProducts);
                                            if (matched) {
                                                handleSelectCatalogProduct(matched, weight);
                                                playPosBeep(isProductWeighted(matched) ? 'weight' : 'success');
                                                setProductSearch('');
                                                setIsSearchFocused(false);
                                            } else if (filteredCatalog.length > 0) {
                                                handleSelectCatalogProduct(filteredCatalog[0]);
                                                playPosBeep('success');
                                                setProductSearch('');
                                                setIsSearchFocused(false);
                                            } else {
                                                playPosBeep('error');
                                            }
                                        }
                                    }
                                }}
                                style={{
                                    width: '100%',
                                    padding: '0.8rem 2.4rem 0.8rem 2.75rem',
                                    borderRadius: '14px',
                                    border: isSearchFocused ? '2px solid #1B6B3A' : '1.5px solid #CBD5E1',
                                    fontSize: '0.92rem',
                                    fontWeight: 600,
                                    color: '#0F172A',
                                    background: '#F8FAFC',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                    transition: 'all 0.15s'
                                }}
                            />
                            {productSearch && (
                                <button
                                    type="button"
                                    onClick={() => setProductSearch('')}
                                    style={{
                                        position: 'absolute',
                                        right: '12px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#94A3B8',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <X size={16} />
                                </button>
                            )}

                            {/* Autocomplete Dropdown */}
                            {isSearchFocused && (
                                <div style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 0,
                                    right: 0,
                                    width: '100%',
                                    maxWidth: '100%',
                                    boxSizing: 'border-box',
                                    background: '#FFFFFF',
                                    border: '1.5px solid #CBD5E1',
                                    borderRadius: '14px',
                                    marginTop: '6px',
                                    maxHeight: '280px',
                                    overflowY: 'auto',
                                    overflowX: 'hidden',
                                    boxShadow: '0 12px 30px -4px rgba(0,0,0,0.12)',
                                    zIndex: 60
                                }}>
                                    {filteredCatalog.length > 0 ? (
                                        filteredCatalog.map((prod, idx) => {
                                            const pPrice = parseFloat(prod.selling_price ?? prod.price ?? prod.rate ?? 0);
                                            const pStock = prod.quantity ?? prod.stock ?? null;
                                            return (
                                                <div
                                                    key={prod.id || idx}
                                                    onClick={() => handleSelectCatalogProduct(prod)}
                                                    style={{
                                                        padding: '0.75rem 1rem',
                                                        borderBottom: '1px solid #F1F5F9',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: '1rem',
                                                        transition: 'background 0.15s'
                                                    }}
                                                    onMouseOver={(e) => e.currentTarget.style.background = '#F0FDF4'}
                                                    onMouseOut={(e) => e.currentTarget.style.background = '#FFFFFF'}
                                                >
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <span style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{prod.name}</span>
                                                            {prod.category && (
                                                                <span style={{ fontSize: '0.68rem', background: '#F1F5F9', color: '#64748B', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>
                                                                    {prod.category}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {(() => {
                                                            let attrs = [];
                                                            if (Array.isArray(prod.attributes)) attrs = prod.attributes;
                                                            else if (typeof prod.attributes === 'string' && prod.attributes.trim()) {
                                                                try {
                                                                    const parsed = JSON.parse(prod.attributes);
                                                                    if (Array.isArray(parsed)) attrs = parsed;
                                                                } catch { /* ignore */ }
                                                            }
                                                            if (attrs.length === 0) return null;
                                                            return (
                                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '3px' }}>
                                                                    {attrs.slice(0, 4).map((attr, aIdx) => (
                                                                        <span
                                                                            key={aIdx}
                                                                            style={{
                                                                                fontSize: '0.64rem',
                                                                                fontWeight: 700,
                                                                                background: '#EEF2FF',
                                                                                color: '#4338CA',
                                                                                border: '1px solid #C7D2FE',
                                                                                padding: '1px 5px',
                                                                                borderRadius: '4px'
                                                                            }}
                                                                        >
                                                                            {attr.key}: {attr.value}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            );
                                                        })()}
                                                        {prod.sku && (
                                                            <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: '2px' }}>
                                                                SKU: {prod.sku}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                        <div style={{ fontWeight: 900, color: '#166534', fontSize: '0.95rem' }}>
                                                            ₹{pPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </div>
                                                        {pStock !== null && (
                                                            <span style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 750 }}>
                                                                Stock: {pStock}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div style={{ padding: '1.25rem', textAlign: 'center', color: '#64748B', maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
                                            <p style={{ margin: 0, fontSize: '0.85rem', wordBreak: 'break-word', overflowWrap: 'anywhere', lineHeight: 1.4 }}>
                                                No catalog product found matching "<strong>{productSearch}</strong>".
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newRow = {
                                                        id: Date.now() + Math.random().toString(36).substring(2, 9),
                                                        name: productSearch.trim(),
                                                        rate: '',
                                                        quantity: 1,
                                                        isCustom: true
                                                    };
                                                    setProducts([...products, newRow]);
                                                    setProductSearch('');
                                                    setIsSearchFocused(false);
                                                }}
                                                style={{
                                                    marginTop: '0.65rem',
                                                    background: '#166534',
                                                    color: 'white',
                                                    border: 'none',
                                                    padding: '6px 14px',
                                                    borderRadius: '10px',
                                                    fontSize: '0.78rem',
                                                    fontWeight: 750,
                                                    cursor: 'pointer',
                                                    maxWidth: '100%',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '4px',
                                                    lineHeight: 1.3
                                                }}
                                            >
                                                <span>+ Add "</span>
                                                <span style={{ 
                                                    maxWidth: '240px', 
                                                    overflow: 'hidden', 
                                                    textOverflow: 'ellipsis', 
                                                    whiteSpace: 'nowrap', 
                                                    display: 'inline-block',
                                                    verticalAlign: 'bottom' 
                                                }}>
                                                    {productSearch}
                                                </span>
                                                <span>" as Custom Item</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Barcode Scanner Button */}
                        <button
                            type="button"
                            onClick={() => setIsCameraScannerOpen(true)}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: 'linear-gradient(135deg, #166534 0%, #15803D 100%)',
                                color: '#FFFFFF',
                                border: 'none',
                                padding: '0.8rem 1.25rem',
                                borderRadius: '14px',
                                fontSize: '0.9rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                boxShadow: '0 4px 12px rgba(22, 101, 52, 0.25)',
                                whiteSpace: 'nowrap',
                                transition: 'all 0.15s'
                            }}
                            onMouseOver={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(22, 101, 52, 0.35)'; }}
                            onMouseOut={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(22, 101, 52, 0.25)'; }}
                            title="Open Camera to Scan Barcode or QR Code"
                        >
                            <Camera size={18} />
                            <span>Scan Barcode</span>
                        </button>

                        {/* Add Custom Item Button */}
                        <button
                            type="button"
                            onClick={handleAddEmptyRow}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: '#FFFFFF',
                                color: '#1E293B',
                                border: '1.5px solid #CBD5E1',
                                padding: '0.8rem 1.15rem',
                                borderRadius: '14px',
                                fontSize: '0.9rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                transition: 'all 0.15s'
                            }}
                            onMouseOver={(e) => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.borderColor = '#94A3B8'; }}
                            onMouseOut={(e) => { e.currentTarget.style.background = '#FFFFFF'; e.currentTarget.style.borderColor = '#CBD5E1'; }}
                        >
                            <Plus size={18} style={{ color: '#166534' }} />
                            <span>Custom Item</span>
                        </button>
                    </div>

                    {/* Quick-Pick Product Chips Carousel */}
                    {quickPickProducts.length > 0 && (
                        <div style={{ marginTop: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 850, color: '#64748B', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Tag size={12} /> Popular:
                            </span>
                            {quickPickProducts.map((p, i) => {
                                const price = parseFloat(p.selling_price ?? p.price ?? p.rate ?? 0);
                                return (
                                    <button
                                        key={p.id || i}
                                        type="button"
                                        onClick={() => handleSelectCatalogProduct(p)}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            background: '#F0FDF4',
                                            border: '1px solid #BBF7D0',
                                            borderRadius: '999px',
                                            padding: '4px 10px',
                                            fontSize: '0.75rem',
                                            fontWeight: 800,
                                            color: '#166534',
                                            cursor: 'pointer',
                                            transition: 'all 0.15s'
                                        }}
                                        onMouseOver={(e) => { e.currentTarget.style.background = '#DCFCE7'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
                                        onMouseOut={(e) => { e.currentTarget.style.background = '#F0FDF4'; e.currentTarget.style.transform = 'translateY(0)'; }}
                                    >
                                        <Plus size={11} strokeWidth={3} />
                                        <span>{p.name}</span>
                                        <span style={{ color: '#047857', fontWeight: 900 }}>₹{price}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* 3. Items Bill Table */}
                <div style={{
                    background: '#FFFFFF',
                    borderRadius: '18px',
                    border: '1px solid #E2E8F0',
                    padding: '1.25rem 1.5rem',
                    marginBottom: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '8px',
                                background: '#F0FDF4',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#166534'
                            }}>
                                <Receipt size={16} />
                            </div>
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 850, color: '#1E293B' }}>
                                Items in Bill ({validProducts.length})
                            </h3>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {heldCarts.length > 0 && (
                                <button
                                    id="btn-view-held-bills-table"
                                    type="button"
                                    onClick={() => setIsHeldCartsModalOpen(true)}
                                    title="View saved held bills"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: '#FEF3C7',
                                        color: '#92400E',
                                        border: '1px solid #FDE68A',
                                        padding: '0.45rem 0.85rem',
                                        borderRadius: '10px',
                                        fontSize: '0.78rem',
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                    }}
                                >
                                    <PauseCircle size={14} /> Held ({heldCarts.length})
                                </button>
                            )}

                            <button
                                id="btn-hold-cart-table"
                                type="button"
                                onClick={handleHoldCart}
                                disabled={products.length === 0}
                                title="Hold current bill to serve next customer"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    background: products.length > 0 ? '#F0FDF4' : '#F8FAFC',
                                    color: products.length > 0 ? '#166534' : '#94A3B8',
                                    border: products.length > 0 ? '1px solid #BBF7D0' : '1px solid #E2E8F0',
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '10px',
                                    fontSize: '0.78rem',
                                    fontWeight: 800,
                                    cursor: products.length === 0 ? 'not-allowed' : 'pointer',
                                    opacity: products.length === 0 ? 0.6 : 1
                                }}
                            >
                                <PauseCircle size={14} /> Hold Cart
                            </button>

                            <button
                                id="btn-clear-cart-table"
                                type="button"
                                onClick={handleClearCart}
                                disabled={products.length === 0}
                                title="Clear all items in cart"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    background: products.length > 0 ? '#FEE2E2' : '#F8FAFC',
                                    color: products.length > 0 ? '#DC2626' : '#94A3B8',
                                    border: products.length > 0 ? '1px solid #FECACA' : '1px solid #E2E8F0',
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '10px',
                                    fontSize: '0.78rem',
                                    fontWeight: 800,
                                    cursor: products.length === 0 ? 'not-allowed' : 'pointer',
                                    opacity: products.length === 0 ? 0.6 : 1
                                }}
                            >
                                <Trash2 size={14} /> Clear Cart
                            </button>

                            {products.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleAddEmptyRow}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: '#F8FAFC',
                                        color: '#1B6B3A',
                                        border: '1px solid #CBD5E1',
                                        padding: '0.45rem 0.85rem',
                                        borderRadius: '10px',
                                        fontSize: '0.78rem',
                                        fontWeight: 800,
                                        cursor: 'pointer',
                                        transition: 'all 0.15s'
                                    }}
                                    onMouseOver={(e) => e.currentTarget.style.background = '#F0FDF4'}
                                    onMouseOut={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                >
                                    <Plus size={14} /> Add Row
                                </button>
                            )}
                        </div>
                    </div>

                    {products.length === 0 ? (
                        /* Clean Empty State */
                        <div style={{
                            padding: '3rem 1.5rem',
                            textAlign: 'center',
                            background: '#F8FAFC',
                            borderRadius: '16px',
                            border: '2px dashed #CBD5E1',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.75rem'
                        }}>
                            <div style={{
                                width: '56px',
                                height: '56px',
                                borderRadius: '50%',
                                background: '#DCFCE7',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#166534'
                            }}>
                                <ShoppingBag size={28} />
                            </div>
                            <div>
                                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 850, color: '#1E293B' }}>
                                    Your Bill is Empty
                                </h4>
                                <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#64748B', maxWidth: '420px' }}>
                                    Search for items above, scan a barcode using camera or scanner gun, tap a popular item, or add a custom row to begin.
                                </p>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                                <button
                                    type="button"
                                    onClick={() => setIsCameraScannerOpen(true)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        background: '#166534',
                                        color: '#FFFFFF',
                                        border: 'none',
                                        padding: '0.55rem 1rem',
                                        borderRadius: '10px',
                                        fontSize: '0.82rem',
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                    }}
                                >
                                    <Camera size={15} /> Scan Barcode
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAddEmptyRow}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        background: '#FFFFFF',
                                        color: '#334155',
                                        border: '1.5px solid #CBD5E1',
                                        padding: '0.55rem 1rem',
                                        borderRadius: '10px',
                                        fontSize: '0.82rem',
                                        fontWeight: 800,
                                        cursor: 'pointer'
                                    }}
                                >
                                    <Plus size={15} /> Add Custom Item
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* Table View */
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 0.5rem', textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        <th style={{ padding: '0.4rem 0.75rem', width: '38%' }}>Item Description</th>
                                        <th style={{ padding: '0.4rem 0.75rem', width: '22%' }}>
                                            Rate (₹) {isMainBranch ? <span style={{ color: '#10B981', fontSize: '0.65rem' }}>👑 Main Rate Authority</span> : <span style={{ color: '#94A3B8', fontSize: '0.65rem' }}>🔒 Locked by Main</span>}
                                        </th>
                                        <th style={{ padding: '0.4rem 0.75rem', width: '22%', textAlign: 'center' }}>Quantity / Weight</th>
                                        <th style={{ padding: '0.4rem 0.75rem', width: '14%', textAlign: 'right' }}>Total (₹)</th>
                                        <th style={{ padding: '0.4rem 0.75rem', width: '4%', textAlign: 'center' }}></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.map((item, index) => {
                                        const isWeighted = Boolean(item.is_weighted || isProductWeighted(item));
                                        const itemTotal = calculateProductTotal(item.rate, item.quantity);
                                        const isHighlighted = highlightedRowId === item.id;

                                        return (
                                            <tr 
                                                key={item.id} 
                                                style={{ 
                                                    background: isHighlighted ? '#ECFDF5' : (isWeighted ? '#F0FDF4' : '#F8FAFC'), 
                                                    borderRadius: '12px',
                                                    border: isWeighted ? '1px solid #BBF7D0' : 'none',
                                                    transition: 'background 0.3s ease'
                                                }}
                                            >
                                                {/* Item Name */}
                                                <td style={{ padding: '0.65rem 0.75rem', borderTopLeftRadius: '12px', borderBottomLeftRadius: '12px' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                        <input
                                                            type="text"
                                                            placeholder="Product Name (e.g. Toor Dal / Basmati Rice)"
                                                            value={item.name}
                                                            onChange={(e) => handleProductChange(index, 'name', e.target.value)}
                                                            required
                                                            style={{
                                                                width: '100%',
                                                                padding: '0.55rem 0.75rem',
                                                                borderRadius: '10px',
                                                                border: isWeighted ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                                                                fontSize: '0.88rem',
                                                                fontWeight: 750,
                                                                color: '#0F172A',
                                                                background: '#FFFFFF',
                                                                outline: 'none',
                                                                boxSizing: 'border-box'
                                                            }}
                                                        />
                                                        {isWeighted && (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                                <span style={{ fontSize: '0.62rem', fontWeight: '850', color: '#166534', background: '#DCFCE7', padding: '1px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                                                                    ⚖️ Sold by Weight ({item.unit || 'KG'})
                                                                </span>
                                                                <span style={{ fontSize: '0.64rem', color: '#15803D', fontWeight: '600' }}>
                                                                    Bag weight entered at billing
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Rate: Main Branch decides price; Sub Branch only views */}
                                                <td style={{ padding: '0.65rem 0.75rem' }}>
                                                    <div style={{ position: 'relative' }}>
                                                        <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', fontWeight: 800, fontSize: '0.85rem' }}>₹</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max={MAX_BILLING_RATE}
                                                            step="0.01"
                                                            maxLength={11}
                                                            placeholder="0.00"
                                                            disabled={!isMainBranch}
                                                            readOnly={!isMainBranch}
                                                            value={item.rate}
                                                            onKeyDown={(e) => {
                                                                if (['e', 'E', '+', '-'].includes(e.key)) {
                                                                    e.preventDefault();
                                                                }
                                                            }}
                                                            onChange={(e) => {
                                                                if (isMainBranch) {
                                                                    handleProductChange(index, 'rate', e.target.value);
                                                                }
                                                            }}
                                                            onWheel={(e) => e.target.blur()}
                                                            required
                                                            title={isMainBranch ? `Main Branch: You can decide and edit the rate (Max ₹${MAX_BILLING_RATE.toLocaleString('en-IN')})` : "Sub Branch: Rate decided by Main Branch (View Only)"}
                                                            style={{
                                                                width: '100%',
                                                                padding: '0.55rem 1.8rem 0.55rem 1.6rem',
                                                                borderRadius: '10px',
                                                                border: isMainBranch ? '1px solid #CBD5E1' : '1px dashed #CBD5E1',
                                                                fontSize: '0.88rem',
                                                                fontWeight: 750,
                                                                color: isMainBranch ? '#0F172A' : '#64748B',
                                                                background: isMainBranch ? '#FFFFFF' : '#F1F5F9',
                                                                outline: 'none',
                                                                cursor: isMainBranch ? 'text' : 'not-allowed',
                                                                boxSizing: 'border-box'
                                                            }}
                                                        />
                                                        <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)' }}>
                                                            {isMainBranch ? (
                                                                <span style={{ fontSize: '0.65rem', color: '#10B981' }} title="Main Branch Rate Authority">👑</span>
                                                            ) : (
                                                                <Lock size={12} color="#94A3B8" title="Price fixed by Main Branch" />
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div style={{ fontSize: '0.64rem', color: '#64748B', marginTop: '2px', textAlign: 'right' }}>
                                                        per {item.unit || (isWeighted ? 'KG' : 'Unit')}
                                                    </div>
                                                </td>

                                                {/* Quantity or Weight depending on product type */}
                                                <td style={{ padding: '0.65rem 0.75rem' }}>
                                                    {isWeighted ? (
                                                        /* Weight Station Input with Quick Weight Pills */
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', background: '#FFFFFF', border: '1.5px solid #10B981', borderRadius: '8px', padding: '2px 6px', width: '100%', boxSizing: 'border-box', justifyContent: 'center' }}>
                                                                <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#166534', paddingRight: '4px' }}>⚖️ Weight:</span>
                                                                <input
                                                                    type="number"
                                                                    step="0.001"
                                                                    min="0.001"
                                                                    max={MAX_BILLING_QUANTITY}
                                                                    disabled={!item.name?.trim()}
                                                                    value={item.name?.trim() ? item.quantity : ''}
                                                                    onKeyDown={(e) => {
                                                                        if (['e', 'E', '+', '-'].includes(e.key)) {
                                                                            e.preventDefault();
                                                                        }
                                                                    }}
                                                                    onChange={(e) => handleProductChange(index, 'quantity', e.target.value)}
                                                                    onWheel={(e) => e.target.blur()}
                                                                    placeholder="1.000"
                                                                    title={!item.name?.trim() ? 'Please enter or select product first' : 'Enter weight'}
                                                                    required
                                                                    style={{
                                                                        width: '65px',
                                                                        textAlign: 'center',
                                                                        padding: '0.35rem 0.2rem',
                                                                        borderRadius: '6px',
                                                                        border: 'none',
                                                                        fontSize: '0.88rem',
                                                                        fontWeight: 850,
                                                                        color: '#15803D',
                                                                        background: 'transparent',
                                                                        cursor: !item.name?.trim() ? 'not-allowed' : 'text',
                                                                        opacity: !item.name?.trim() ? 0.45 : 1,
                                                                        outline: 'none'
                                                                    }}
                                                                />
                                                                <span style={{ fontSize: '0.72rem', fontWeight: '850', color: '#166534', paddingLeft: '2px' }}>
                                                                    {item.unit || 'KG'}
                                                                </span>
                                                            </div>

                                                            {/* Quick Bag Weight Presets for Fast Billing */}
                                                            <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                                {QUICK_WEIGHT_PRESETS.slice(1).map(p => (
                                                                    <button
                                                                        key={p.label}
                                                                        type="button"
                                                                        disabled={!item.name?.trim()}
                                                                        onClick={() => {
                                                                            if (!item.name?.trim()) {
                                                                                showToast('⚠️ Please enter or select a product before selecting weight.');
                                                                                return;
                                                                            }
                                                                            handleProductChange(index, 'quantity', p.kg);
                                                                        }}
                                                                        style={{
                                                                            padding: '1px 5px',
                                                                            borderRadius: '4px',
                                                                            border: (parseFloat(item.quantity) === p.kg) ? '1px solid #10B981' : '1px solid #CBD5E1',
                                                                            background: (parseFloat(item.quantity) === p.kg) ? '#DCFCE7' : '#FFFFFF',
                                                                            color: (parseFloat(item.quantity) === p.kg) ? '#166534' : '#475569',
                                                                            fontSize: '0.62rem',
                                                                            fontWeight: '800',
                                                                            cursor: !item.name?.trim() ? 'not-allowed' : 'pointer',
                                                                            opacity: !item.name?.trim() ? 0.4 : 1
                                                                        }}
                                                                    >
                                                                        {p.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        /* Discrete Quantity with Smooth Stepper Buttons */
                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                                                            <button
                                                                type="button"
                                                                disabled={!item.name?.trim() || parseFloat(item.quantity) <= 1}
                                                                onClick={() => handleQuantityChange(index, -1)}
                                                                title={!item.name?.trim() ? 'Please enter product name first' : 'Decrease quantity'}
                                                                style={{
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '8px',
                                                                    border: '1px solid #CBD5E1',
                                                                    background: '#FFFFFF',
                                                                    color: '#475569',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    cursor: (!item.name?.trim() || parseFloat(item.quantity) <= 1) ? 'not-allowed' : 'pointer',
                                                                    opacity: (!item.name?.trim() || parseFloat(item.quantity) <= 1) ? 0.35 : 1,
                                                                    fontWeight: 900
                                                                }}
                                                            >
                                                                <Minus size={13} strokeWidth={3} />
                                                            </button>
                                                            
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max={MAX_BILLING_QUANTITY}
                                                                step="1"
                                                                disabled={!item.name?.trim()}
                                                                value={item.name?.trim() ? item.quantity : ''}
                                                                onChange={(e) => handleProductChange(index, 'quantity', e.target.value)}
                                                                onWheel={(e) => e.target.blur()}
                                                                placeholder="1"
                                                                onKeyDown={(e) => {
                                                                    if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                                required
                                                                title={!item.name?.trim() ? 'Please enter product name first' : `Enter quantity (Max ${MAX_BILLING_QUANTITY})`}
                                                                style={{
                                                                    width: '58px',
                                                                    textAlign: 'center',
                                                                    padding: '0.5rem 0.25rem',
                                                                    borderRadius: '8px',
                                                                    border: '1px solid #CBD5E1',
                                                                    fontSize: '0.88rem',
                                                                    fontWeight: 850,
                                                                    color: '#0F172A',
                                                                    background: !item.name?.trim() ? '#F8FAFC' : '#FFFFFF',
                                                                    cursor: !item.name?.trim() ? 'not-allowed' : 'text',
                                                                    outline: 'none'
                                                                }}
                                                            />

                                                            <button
                                                                type="button"
                                                                disabled={!item.name?.trim() || parseFloat(item.quantity) >= MAX_BILLING_QUANTITY}
                                                                onClick={() => handleQuantityChange(index, 1)}
                                                                title={!item.name?.trim() ? 'Please enter product name first' : 'Increase quantity'}
                                                                style={{
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '8px',
                                                                    border: '1px solid #CBD5E1',
                                                                    background: '#FFFFFF',
                                                                    color: '#166534',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    cursor: (!item.name?.trim() || parseFloat(item.quantity) >= MAX_BILLING_QUANTITY) ? 'not-allowed' : 'pointer',
                                                                    opacity: (!item.name?.trim() || parseFloat(item.quantity) >= MAX_BILLING_QUANTITY) ? 0.35 : 1,
                                                                    fontWeight: 900
                                                                }}
                                                            >
                                                                <Plus size={13} strokeWidth={3} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Line Item Total */}
                                                <td style={{ padding: '0.65rem 0.75rem', textAlign: 'right', fontWeight: 900, color: '#166534', fontSize: '0.95rem' }}>
                                                    <div>
                                                        ₹{(isFinite(itemTotal) ? itemTotal : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </div>
                                                    {isWeighted && (
                                                        <div style={{ fontSize: '0.64rem', color: '#64748B', fontWeight: '600' }}>
                                                            {item.quantity} {item.unit || 'KG'} @ ₹{item.rate}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Delete Row Button */}
                                                <td style={{ padding: '0.65rem 0.75rem', borderTopRightRadius: '12px', borderBottomRightRadius: '12px', textAlign: 'center' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveProduct(index)}
                                                        style={{
                                                            width: '30px',
                                                            height: '30px',
                                                            borderRadius: '8px',
                                                            border: 'none',
                                                            background: 'transparent',
                                                            color: '#94A3B8',
                                                            cursor: 'pointer',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            transition: 'all 0.15s'
                                                        }}
                                                        onMouseOver={(e) => { e.currentTarget.style.background = '#FEE2E2'; e.currentTarget.style.color = '#DC2626'; }}
                                                        onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94A3B8'; }}
                                                        title="Remove item"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* 4. Bottom Sticky Summary Strip & Instant Submit */}
                <div style={{
                    background: 'linear-gradient(135deg, #064E3B 0%, #166534 100%)',
                    borderRadius: '20px',
                    padding: '1.25rem 1.75rem',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1.25rem',
                    boxShadow: '0 10px 25px -5px rgba(22, 101, 52, 0.4)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '2.5rem', flexWrap: 'wrap' }}>
                        <div>
                            <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#A7F3D0', letterSpacing: '0.04em' }}>
                                Total Items
                            </span>
                            <span style={{ fontSize: '1.35rem', fontWeight: 900 }}>
                                {totalQuantity} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#D1FAE5' }}>units ({validProducts.length} products)</span>
                            </span>
                        </div>

                        <div>
                            <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#A7F3D0', letterSpacing: '0.04em' }}>
                                Payment By
                            </span>
                            <span style={{ fontSize: '1.15rem', fontWeight: 850, color: '#FFFFFF' }}>
                                {paymentMode}
                            </span>
                        </div>

                        <div>
                            <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#A7F3D0', letterSpacing: '0.04em' }}>
                                Grand Total
                            </span>
                            <span style={{ fontSize: '1.85rem', fontWeight: 900, color: '#FFFFFF' }}>
                                ₹{(isFinite(grandTotal) ? grandTotal : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <button
                            id="btn-submit-bill"
                            type="submit"
                            disabled={validProducts.length === 0}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: validProducts.length > 0 ? '#FFFFFF' : '#F1F5F9',
                                color: validProducts.length > 0 ? '#166534' : '#94A3B8',
                                border: 'none',
                                padding: '0.85rem 1.75rem',
                                borderRadius: '14px',
                                fontSize: '0.98rem',
                                fontWeight: 900,
                                cursor: validProducts.length === 0 ? 'not-allowed' : 'pointer',
                                boxShadow: validProducts.length > 0 ? '0 4px 14px rgba(0,0,0,0.15)' : 'none',
                                opacity: validProducts.length === 0 ? 0.6 : 1,
                                transition: 'all 0.15s'
                            }}
                            onMouseOver={(e) => { 
                                if (validProducts.length > 0) {
                                    e.currentTarget.style.transform = 'translateY(-1px)'; 
                                    e.currentTarget.style.boxShadow = '0 6px 18px rgba(0,0,0,0.2)'; 
                                }
                            }}
                            onMouseOut={(e) => { 
                                e.currentTarget.style.transform = 'translateY(0)'; 
                                e.currentTarget.style.boxShadow = validProducts.length > 0 ? '0 4px 14px rgba(0,0,0,0.15)' : 'none'; 
                            }}
                        >
                            <CheckCircle2 size={20} />
                            <span>Save & Print Bill</span>
                        </button>
                    </div>
                </div>
            </form>

            {/* 5. Instant Thermal Receipt Modal */}
            {showReceiptModal && submittedRecord && (
                <div className="cliks-receipt-modal-backdrop" style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.6)',
                    backdropFilter: 'blur(6px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div className="cliks-receipt-modal-card" style={{
                        background: '#FFFFFF',
                        borderRadius: '20px',
                        width: '100%',
                        maxWidth: '440px',
                        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                        overflow: 'hidden'
                    }}>
                        {/* Dynamic Page Print CSS Rule for Thermal Receipt */}
                        <style dangerouslySetInnerHTML={{ __html: `
                            @media print {
                                @page { size: 80mm auto; margin: 0; }
                                html, body {
                                    margin: 0 !important;
                                    padding: 0 !important;
                                    background: #FFFFFF !important;
                                    width: 100% !important;
                                    height: auto !important;
                                    overflow: visible !important;
                                }
                                body * { visibility: hidden !important; }
                                .cliks-receipt-modal-backdrop {
                                    position: static !important;
                                    inset: auto !important;
                                    background: transparent !important;
                                    display: block !important;
                                    visibility: visible !important;
                                    overflow: visible !important;
                                    padding: 0 !important;
                                    margin: 0 !important;
                                }
                                .cliks-receipt-modal-card {
                                    box-shadow: none !important;
                                    border-radius: 0 !important;
                                    overflow: visible !important;
                                    max-width: 80mm !important;
                                    width: 80mm !important;
                                    visibility: visible !important;
                                    position: static !important;
                                    margin: 0 !important;
                                    padding: 0 !important;
                                }
                                #printable-bill-receipt, #printable-bill-receipt * { 
                                    visibility: visible !important; 
                                    color: #000000 !important;
                                }
                                #printable-bill-receipt {
                                    display: block !important;
                                    position: static !important;
                                    width: 80mm !important;
                                    max-width: 80mm !important;
                                    margin: 0 !important;
                                    padding: 6px !important;
                                    background: #FFFFFF !important;
                                }
                                .no-print { display: none !important; }
                            }
                        ` }} />

                        {/* Receipt Top Bar */}
                        <div className="no-print" style={{
                            padding: '1rem 1.25rem',
                            background: '#F8FAFC',
                            borderBottom: '1px solid #E2E8F0',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <CheckCircle2 size={18} style={{ color: '#16A34A' }} />
                                <span style={{ fontWeight: 850, fontSize: '0.9rem', color: '#1E293B' }}>Bill Generated Successfully</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowReceiptModal(false)}
                                style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Printable Thermal Receipt Layout */}
                        <div id="printable-bill-receipt" style={{ padding: '1.5rem', fontFamily: "'Courier New', Courier, monospace" }}>
                            <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                                <h3 style={{ margin: '0 0 4px 0', fontSize: '1.2rem', fontWeight: 900, color: '#0F172A', fontFamily: 'sans-serif' }}>
                                    TAX INVOICE / CASH BILL
                                </h3>
                                <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B' }}>
                                    Bill #{submittedRecord.id}
                                </p>
                                <p style={{ margin: '2px 0 0 0', fontSize: '0.74rem', color: '#64748B' }}>
                                    {submittedRecord.formattedDate}
                                </p>
                            </div>

                            <div style={{ borderTop: '1px dashed #CBD5E1', borderBottom: '1px dashed #CBD5E1', padding: '0.6rem 0', margin: '0.75rem 0', fontSize: '0.78rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Customer:</span>
                                    <strong>{submittedRecord.customerName}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                                    <span>Payment Mode:</span>
                                    <strong>{submittedRecord.paymentMode || 'Cash'}</strong>
                                </div>
                            </div>

                            {/* Items List */}
                            <table style={{ width: '100%', fontSize: '0.78rem', margin: '0.75rem 0', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B' }}>
                                        <th style={{ padding: '4px 0' }}>Item</th>
                                        <th style={{ padding: '4px 0', textAlign: 'center' }}>Qty</th>
                                        <th style={{ padding: '4px 0', textAlign: 'right' }}>Rate</th>
                                        <th style={{ padding: '4px 0', textAlign: 'right' }}>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {submittedRecord.products.map((item, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px dotted #F1F5F9' }}>
                                            <td style={{ padding: '4px 0', fontWeight: 600 }}>
                                                {item.name}
                                                {item.unit && item.unit !== 'PCS' && (
                                                    <span style={{ fontSize: '0.65rem', color: '#166534', fontWeight: 700, display: 'block' }}>
                                                        ⚖️ {item.unit}
                                                    </span>
                                                )}
                                            </td>
                                            <td style={{ padding: '4px 0', textAlign: 'center' }}>
                                                {item.quantity} {item.unit && item.unit !== 'PCS' ? item.unit : ''}
                                            </td>
                                            <td style={{ padding: '4px 0', textAlign: 'right' }}>₹{item.rate}</td>
                                            <td style={{ padding: '4px 0', textAlign: 'right', fontWeight: 700 }}>₹{item.total}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* Total Breakdown */}
                            <div style={{ borderTop: '1.5px dashed #0F172A', paddingTop: '0.6rem', marginTop: '0.6rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                                    <span>Total Items:</span>
                                    <strong>{submittedRecord.totalQuantity}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 900, marginTop: '4px', color: '#0F172A' }}>
                                    <span>GRAND TOTAL:</span>
                                    <span>₹{submittedRecord.grandTotal.toFixed(2)}</span>
                                </div>
                            </div>

                            <p style={{ textAlign: 'center', fontSize: '0.72rem', color: '#94A3B8', marginTop: '1.25rem', marginBottom: 0 }}>
                                Thank you for your business!
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="no-print" style={{
                            padding: '1rem 1.25rem',
                            background: '#F8FAFC',
                            borderTop: '1px solid #E2E8F0',
                            display: 'flex',
                            gap: '0.65rem'
                        }}>
                            <button
                                type="button"
                                onClick={handlePrintReceipt}
                                style={{
                                    flex: 1,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                    background: '#166534',
                                    color: '#FFFFFF',
                                    border: 'none',
                                    padding: '0.65rem',
                                    borderRadius: '10px',
                                    fontWeight: 800,
                                    fontSize: '0.85rem',
                                    cursor: 'pointer'
                                }}
                            >
                                <Printer size={16} /> Print Receipt
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowReceiptModal(false);
                                    setActiveTab('records');
                                }}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '5px',
                                    background: '#FFFFFF',
                                    color: '#475569',
                                    border: '1px solid #CBD5E1',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '10px',
                                    fontWeight: 750,
                                    fontSize: '0.85rem',
                                    cursor: 'pointer'
                                }}
                            >
                                View Records
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowReceiptModal(false)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '5px',
                                    background: '#E2E8F0',
                                    color: '#1E293B',
                                    border: 'none',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '10px',
                                    fontWeight: 750,
                                    fontSize: '0.85rem',
                                    cursor: 'pointer'
                                }}
                            >
                                + New Bill
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Barcode & QR Camera Scanner Modal */}
            <CameraBarcodeScannerModal
                isOpen={isCameraScannerOpen}
                onClose={() => setIsCameraScannerOpen(false)}
                onScanProduct={handleBarcodeScan}
                lastScannedItem={lastScannedItem}
            />

            {/* Floating Barcode Scan Toast Notification */}
            {scanNotification && (
                <div style={{
                    position: 'fixed',
                    bottom: '24px',
                    right: '24px',
                    background: scanNotification.type === 'error' ? '#EF4444' : '#166534',
                    color: '#FFFFFF',
                    padding: '12px 20px',
                    borderRadius: '14px',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
                    zIndex: 2000,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.88rem',
                    fontWeight: 800
                }}>
                    <span>{scanNotification.type === 'error' ? '⚠️' : '✅'}</span>
                    <span>{scanNotification.message}</span>
                </div>
            )}
            {/* Held Bills & Carts Modal */}
            {isHeldCartsModalOpen && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.5)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '24px',
                        maxWidth: '560px',
                        width: '100%',
                        padding: '2rem',
                        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
                        maxHeight: '85vh',
                        overflowY: 'auto'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 850, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span>⏸️</span> Held Bills ({heldCarts.length})
                                </h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                                    Draft bills put on hold. Click Restore to resume billing.
                                </p>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {heldCarts.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearAllHeldCarts}
                                        style={{
                                            background: '#FEE2E2',
                                            color: '#DC2626',
                                            border: '1px solid #FECACA',
                                            borderRadius: '8px',
                                            padding: '5px 10px',
                                            fontSize: '0.75rem',
                                            fontWeight: 750,
                                            cursor: 'pointer'
                                        }}
                                        title="Delete all held bills from database"
                                    >
                                        Clear All
                                    </button>
                                )}
                                <button
                                    onClick={() => setIsHeldCartsModalOpen(false)}
                                    style={{ background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '8px', cursor: 'pointer', color: '#64748B' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {heldCarts.length === 0 ? (
                            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                                <p style={{ margin: 0, fontWeight: 700, color: '#64748B' }}>No Held Bills</p>
                                <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>Bills put on hold will appear here.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {heldCarts.map((held) => (
                                    <div
                                        key={held.id}
                                        style={{
                                            background: '#F8FAFC',
                                            border: '1px solid #E2E8F0',
                                            borderRadius: '14px',
                                            padding: '1rem 1.25rem',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: '1rem'
                                        }}
                                    >
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                <strong style={{ fontSize: '0.95rem', color: '#0F172A' }}>{held.label}</strong>
                                                <span style={{ fontSize: '0.7rem', color: '#64748B', background: '#E2E8F0', padding: '1px 6px', borderRadius: '4px' }}>
                                                    {held.date || held.formattedDate}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '4px' }}>
                                                {held.products?.length} items ({held.products?.slice(0, 2).map(p => p.name).join(', ')}{held.products?.length > 2 ? '...' : ''})
                                            </div>
                                            <div style={{ fontSize: '0.9rem', fontWeight: 900, color: '#166534', marginTop: '4px' }}>
                                                ₹{parseFloat(held.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                            <button
                                                type="button"
                                                onClick={() => handleRestoreHeldCart(held)}
                                                style={{
                                                    background: '#166534',
                                                    color: '#FFFFFF',
                                                    border: 'none',
                                                    padding: '0.5rem 0.85rem',
                                                    borderRadius: '10px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 800,
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '5px'
                                                }}
                                            >
                                                <Play size={13} fill="currentColor" /> Restore
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteHeldCart(held.id, e)}
                                                style={{
                                                    background: '#FEE2E2',
                                                    color: '#DC2626',
                                                    border: 'none',
                                                    padding: '0.5rem 0.6rem',
                                                    borderRadius: '10px',
                                                    cursor: 'pointer'
                                                }}
                                                title="Delete held cart"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Floating Toast Notification */}
            {toastMsg && (
                <div style={{
                    position: 'fixed',
                    bottom: '24px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: '#0F172A',
                    color: '#FFFFFF',
                    padding: '0.85rem 1.4rem',
                    borderRadius: '14px',
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)',
                    fontSize: '0.88rem',
                    fontWeight: 750,
                    zIndex: 2000,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    animation: 'fadeIn 0.2s ease'
                }}>
                    <span>{toastMsg}</span>
                    <button onClick={() => setToastMsg(null)} style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer', marginLeft: '6px' }}>
                        <X size={15} />
                    </button>
                </div>
            )}
        </div>
    );
};

export default SimpleBilling;

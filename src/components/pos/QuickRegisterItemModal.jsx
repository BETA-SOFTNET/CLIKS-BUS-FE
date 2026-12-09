/* eslint-disable react/prop-types */
import React, { useState, useEffect, useRef, useContext, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Info, Loader2, Scale, Barcode, RefreshCw, Image as ImageIcon, Upload, Trash2, Printer, Tag, AlertTriangle } from 'lucide-react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { productsService, inventoryService, hsnService, stockService } from '../../services';
import { CurrencyContext } from '../../context/CurrencyContext';
import { isProductWeighted } from '../../utils/weightBillingHelper';
import { generateEan13Barcode } from '../../utils/barcodeScannerHelper';
import { ProductBarcodeGraphic } from '../common/ProductBarcodeGraphic';

const DEFAULT_CATEGORIES = [
    'General',
    'Electronics',
    'Groceries & FMCG',
    'Clothing & Apparel',
    'Food & Beverages',
    'Stationery & Office',
    'Hardware & Tools',
    'Health & Beauty',
    'Home & Kitchen',
    'Footwear',
    'Pharmacy & Medical',
    'Automotive & Spares',
    'Toys & Games',
    'Books & Media',
    'Services'
];

export const QuickRegisterItemModal = ({
    isOpen = true,
    onClose,
    editingProduct = null,
    currency: propCurrency,
    dbWarehouses = [],
    existingCategories = [],
    onSuccess
}) => {
    const currencyCtx = useContext(CurrencyContext);
    const currency = propCurrency || currencyCtx?.currency || { symbol: '₹' };
    const queryClient = useQueryClient();


    const [name, setName] = useState('');
    const [sellingPrice, setSellingPrice] = useState('');
    const [sellingPriceError, setSellingPriceError] = useState('');
    const [unit, setUnit] = useState('PCS');
    const [isWeighted, setIsWeighted] = useState(false);
    const [openingStock, setOpeningStock] = useState('');
    const [isUnlimited, setIsUnlimited] = useState(false);
    const [category, setCategory] = useState('General');
    const [isCustomCategory, setIsCustomCategory] = useState(false);
    const [customCategoriesList, setCustomCategoriesList] = useState([]);
    const [categoryError, setCategoryError] = useState('');
    const [barcodeError, setBarcodeError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [taxRate, setTaxRate] = useState('18% GST');
    const [sku, setSku] = useState('');
    const [barcode, setBarcode] = useState('');
    const [batchNumber, setBatchNumber] = useState('');
    const [mrp, setMrp] = useState('');
    const [discountPercent, setDiscountPercent] = useState('');
    const [itemCondition, setItemCondition] = useState('normal'); // 'normal' | 'damaged' | 'expired'
    const [expiryDate, setExpiryDate] = useState('');
    const [hsnCode, setHsnCode] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const fileInputRef = useRef(null);

    const handleImageUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('Please select a valid image file (PNG, JPG, WEBP, SVG).');
            return;
        }

        if (file.size > 2.5 * 1024 * 1024) {
            alert('File size exceeds 2.5MB. Please choose a smaller image.');
            return;
        }

        setIsUploadingImage(true);
        const reader = new FileReader();
        reader.onloadend = () => {
            setImageUrl(reader.result);
            setIsUploadingImage(false);
        };
        reader.onerror = () => {
            alert('Failed to read image file.');
            setIsUploadingImage(false);
        };
        reader.readAsDataURL(file);
    };

    // Fetch live categories from database
    const { data: dbCategories = [] } = useQuery({
        queryKey: ['product-categories'],
        queryFn: async () => {
            try {
                const res = await productsService.getCategories();
                if (Array.isArray(res)) return res;
                if (Array.isArray(res?.categories)) return res.categories;
                if (Array.isArray(res?.data)) return res.data;
                return [];
            } catch {
                return [];
            }
        },
        staleTime: 1000 * 60 * 5,
        enabled: Boolean(isOpen)
    });

    // Available categories deduplicated
    const availableCategories = useMemo(() => {
        const set = new Set(DEFAULT_CATEGORIES);

        const safeExisting = Array.isArray(existingCategories)
            ? existingCategories
            : (Array.isArray(existingCategories?.categories) ? existingCategories.categories : []);
        safeExisting.forEach(c => {
            const val = typeof c === 'string' ? c.trim() : (c?.name || c?.category_name || c?.category || '');
            if (val && val !== 'All') set.add(val);
        });

        const safeDbCats = Array.isArray(dbCategories)
            ? dbCategories
            : (Array.isArray(dbCategories?.categories)
                ? dbCategories.categories
                : (Array.isArray(dbCategories?.data) ? dbCategories.data : []));
        safeDbCats.forEach(c => {
            const val = typeof c === 'string' ? c.trim() : (c?.category_name || c?.name || c?.category || '');
            if (val && val !== 'All') set.add(val);
        });

        const safeCustom = Array.isArray(customCategoriesList) ? customCategoriesList : [];
        safeCustom.forEach(c => {
            if (c && typeof c === 'string' && c.trim()) set.add(c.trim());
        });

        if (category && typeof category === 'string' && category.trim() && !isCustomCategory) {
            set.add(category.trim());
        }

        return Array.from(set);
    }, [existingCategories, dbCategories, customCategoriesList, category, isCustomCategory]);

    const handleSwitchToList = () => {
        setCategoryError('');
        if (category && category.trim()) {
            const trimmed = category.trim();
            setCustomCategoriesList(prev => Array.from(new Set([...prev, trimmed])));
            setCategory(trimmed);
        } else {
            setCategory('General');
        }
        setIsCustomCategory(false);
    };

    // HSN Intelligent Search State
    const [hsnSuggestions, setHsnSuggestions] = useState([]);
    const [isHsnLoading, setIsHsnLoading] = useState(false);
    const [showHsnDropdown, setShowHsnDropdown] = useState(false);
    const [hasSearchedHsn, setHasSearchedHsn] = useState(false);
    const [hsnQueryOverride, setHsnQueryOverride] = useState('');
    const [userTypedHsnCode, setUserTypedHsnCode] = useState(false);
    const [isAutoSuggestedHsn, setIsAutoSuggestedHsn] = useState(false);

    // HSN Info Description Popover State & Ref
    const [showHsnInfoPopover, setShowHsnInfoPopover] = useState(false);
    const [hsnInfoDescription, setHsnInfoDescription] = useState('');
    const [isHsnInfoLoading, setIsHsnInfoLoading] = useState(false);
    const hsnContainerRef = useRef(null);
    const lastSuggestedNameRef = useRef('');

    // Initialize or reset form state when modal opens or editingProduct changes
    useEffect(() => {
        if (!isOpen) return;

        if (editingProduct) {
            setName(editingProduct.name || editingProduct.product_name || '');
            setSellingPrice(editingProduct.price ? String(editingProduct.price) : (editingProduct.selling_price ? String(editingProduct.selling_price) : ''));
            const resolvedUnit = editingProduct.unit || editingProduct.primary_unit || 'PCS';
            setUnit(resolvedUnit);
            setIsWeighted(Boolean(editingProduct.is_weighted || editingProduct.sold_by_weight || isProductWeighted(editingProduct)));
            const editingUnlimited = Boolean(editingProduct.isUnlimited || editingProduct.is_unlimited || (parseFloat(editingProduct.quantity) >= 999000));
            setIsUnlimited(editingUnlimited);
            setOpeningStock(editingUnlimited ? '999999' : (editingProduct.quantity !== undefined ? String(editingProduct.quantity) : ''));
            const catVal = (editingProduct.category || editingProduct.category_name || 'General').trim();
            setCategory(catVal || 'General');
            setIsCustomCategory(false);
            if (catVal && !DEFAULT_CATEGORIES.includes(catVal)) {
                setCustomCategoriesList(prev => Array.from(new Set([...prev, catVal])));
            }
            const taxVal = (editingProduct.tax_percentage !== undefined && editingProduct.tax_percentage !== null)
                ? editingProduct.tax_percentage
                : ((editingProduct.tax_rate !== undefined && editingProduct.tax_rate !== null)
                    ? editingProduct.tax_rate
                    : ((editingProduct.taxRate !== undefined && editingProduct.taxRate !== null)
                        ? editingProduct.taxRate
                        : 18));
            setTaxRate(`${taxVal}% GST`);
            setSku(editingProduct.sku || '');
            setBarcode(editingProduct.barcode || '');
            const rawP = editingProduct.rawProduct || editingProduct;
            setBatchNumber(editingProduct.batch_number || rawP.batch_number || '');
            const editMrp = editingProduct.mrp ?? rawP.mrp ?? '';
            setMrp(editMrp !== '' && Number(editMrp) > 0 ? String(editMrp) : '');
            const editDisc = editingProduct.discount_percentage ?? editingProduct.discount ?? rawP.discount_percentage ?? rawP.discount ?? '';
            setDiscountPercent(editDisc !== '' && Number(editDisc) > 0 ? String(editDisc) : '');
            const editExp = editingProduct.expiry_date || rawP.expiry_date || '';
            setExpiryDate(editExp ? String(editExp).slice(0, 10) : '');
            const isDmg = editingProduct.status === 'damaged' || rawP.status === 'damaged' || (parseFloat(editingProduct.damaged_stock ?? rawP.damaged_stock ?? 0) > 0);
            const isExp = editingProduct.status === 'expired' || rawP.status === 'expired' || (parseFloat(editingProduct.expired_stock ?? rawP.expired_stock ?? 0) > 0) || (editExp && new Date(String(editExp).slice(0, 10)) < new Date(new Date().toDateString()));
            setItemCondition(isExp ? 'expired' : (isDmg ? 'damaged' : 'normal'));
            const existingImg = editingProduct.image_url || editingProduct.imageUrl || editingProduct.image || editingProduct.photo || editingProduct.thumbnail || editingProduct.rawProduct?.image_url || editingProduct.rawProduct?.imageUrl || '';
            setImageUrl(existingImg || '');

            // Fallback lookup in query cache if editingProduct doesn't have hsn_code
            let resolvedHsn = editingProduct.hsn_code || editingProduct.hsnCode || editingProduct.hsn || editingProduct.hsn_sac || editingProduct.rawProduct?.hsn_code || editingProduct.rawProduct?.hsnCode || '';
            if (!resolvedHsn) {
                const posCatalog = queryClient.getQueryData(['pos-catalog']) || [];
                const cachedProducts = queryClient.getQueryData(['products']) || [];
                const cachedInv = queryClient.getQueryData(['inventory']) || [];
                const cachedStocks = queryClient.getQueryData(['stocks']) || [];
                const allCached = [...posCatalog, ...cachedProducts, ...cachedInv, ...cachedStocks];

                const targetSku = (editingProduct.sku || '').trim().toLowerCase();
                const targetName = (editingProduct.name || editingProduct.product_name || '').trim().toLowerCase();
                const targetId = editingProduct.id ? String(editingProduct.id) : null;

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

            setHsnCode(resolvedHsn || '');
            setHsnQueryOverride('');
            setUserTypedHsnCode(Boolean(resolvedHsn));
            setIsAutoSuggestedHsn(false);

            // Fetch live product from APIs if hsnCode is still empty, or auto-discover from HSN master taxonomy
            if (!resolvedHsn) {
                const targetSku = (editingProduct.sku || '').trim().toLowerCase();
                const targetName = (editingProduct.name || editingProduct.product_name || '').trim().toLowerCase();
                const targetId = editingProduct.id ? String(editingProduct.id) : null;

                Promise.all([
                    productsService?.getProducts ? productsService.getProducts().catch(() => []) : Promise.resolve([]),
                    inventoryService?.getInventory ? inventoryService.getInventory().catch(() => []) : Promise.resolve([]),
                    stockService?.getStocks ? stockService.getStocks().catch(() => []) : Promise.resolve([])
                ]).then(([prods, invs, stocks]) => {
                    const allItems = [...(prods || []), ...(invs || []), ...(stocks || [])];
                    const found = allItems.find(item => {
                        const code = item.hsn_code || item.hsnCode || item.hsn || item.hsn_sac;
                        if (!code) return false;
                        const iSku = (item.sku || '').trim().toLowerCase();
                        const iName = (item.name || item.product_name || '').trim().toLowerCase();
                        const iId = item.id ? String(item.id) : null;
                        return (targetSku && iSku && targetSku === iSku) ||
                               (targetId && iId && targetId === iId) ||
                               (targetName && iName && targetName === iName);
                    });

                    if (found) {
                        const code = found.hsn_code || found.hsnCode || found.hsn || found.hsn_sac;
                        setHsnCode(code);
                        setUserTypedHsnCode(true);
                        setIsAutoSuggestedHsn(false);
                    } else if (targetName && targetName.length >= 2) {
                        // Intelligent HSN auto-discovery from HSN master table based on product name
                        hsnService.searchHSN(targetName).then(results => {
                            if (results && results.length > 0) {
                                const best = results[0];
                                const bestCode = best?.hsnCode || best?.hsn_code;
                                if (bestCode) {
                                    setHsnCode(bestCode);
                                    setHsnInfoDescription(best.description || '');
                                    setIsAutoSuggestedHsn(true);
                                    setHsnSuggestions(results);
                                }
                            }
                        }).catch(() => {});
                    }
                }).catch(() => {});
            }
        } else {
            setName('');
            setSellingPrice('');
            setSellingPriceError('');
            setUnit('PCS');
            setIsWeighted(false);
            setOpeningStock('');
            setIsUnlimited(false);
            setCategory('General');
            setIsCustomCategory(false);
            setTaxRate('18% GST');
            setSku('');
            setBarcode('');
            setBatchNumber('');
            setMrp('');
            setDiscountPercent('');
            setItemCondition('normal');
            setExpiryDate('');
            setHsnCode('');
            setImageUrl('');
            setHsnQueryOverride('');
            setUserTypedHsnCode(false);
            setIsAutoSuggestedHsn(false);
            lastSuggestedNameRef.current = '';
        }
        setHsnSuggestions([]);
        setShowHsnDropdown(false);
        setShowHsnInfoPopover(false);
        setCategoryError('');
        setBarcodeError('');
        setSubmitError('');
    }, [isOpen, editingProduct]);

    const fetchAndShowHsnDescription = async (codeToFetch) => {
        const code = (codeToFetch || hsnCode || '').trim();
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

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (hsnContainerRef.current && !hsnContainerRef.current.contains(event.target)) {
                setShowHsnInfoPopover(false);
                setShowHsnDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 1. Intelligent HSN auto-suggestion when user types Product Name
    useEffect(() => {
        if (!isOpen) return;

        const term = (name || '').trim();

        // When item name is erased or less than 2 characters:
        // Clear HSN code, clear suggestions, close dropdown, and reset flags
        if (term.length < 2) {
            setHsnSuggestions([]);
            setShowHsnDropdown(false);
            setHsnCode('');
            setHsnInfoDescription('');
            setIsAutoSuggestedHsn(false);
            setUserTypedHsnCode(false);
            lastSuggestedNameRef.current = '';
            return;
        }

        // If user manually typed an HSN code directly into the HSN input for this exact product name, don't overwrite it
        if (userTypedHsnCode && lastSuggestedNameRef.current && lastSuggestedNameRef.current.toLowerCase() === term.toLowerCase()) {
            return;
        }

        const timer = setTimeout(() => {
            setIsHsnLoading(true);
            setHasSearchedHsn(true);
            hsnService.searchHSN(term)
                .then(results => {
                    const safeResults = Array.isArray(results) ? results : [];
                    setHsnSuggestions(safeResults);
                    if (safeResults.length > 0) {
                        const top = safeResults[0];
                        const code = top?.hsnCode || top?.hsn_code;
                        if (code) {
                            setHsnCode(code);
                            setHsnInfoDescription(top.description || '');
                            setIsAutoSuggestedHsn(true);
                            lastSuggestedNameRef.current = term;
                        }
                        setShowHsnDropdown(true);
                    } else {
                        setShowHsnDropdown(false);
                        setHsnCode('');
                        setHsnInfoDescription('');
                        setIsAutoSuggestedHsn(false);
                        lastSuggestedNameRef.current = term;
                    }
                })
                .catch(() => {
                    setHsnSuggestions([]);
                    setShowHsnDropdown(false);
                })
                .finally(() => {
                    setIsHsnLoading(false);
                });
        }, 300);

        return () => clearTimeout(timer);
    }, [isOpen, name]);

    // 2. Manual HSN search when user interacts with HSN input
    useEffect(() => {
        if (!isOpen || !userTypedHsnCode) return;

        const query = (hsnQueryOverride || hsnCode || '').trim();
        if (query.length < 2) {
            setHsnSuggestions([]);
            setHasSearchedHsn(false);
            return;
        }

        const timer = setTimeout(() => {
            setIsHsnLoading(true);
            setHasSearchedHsn(true);
            hsnService.searchHSN(query)
                .then(results => {
                    setHsnSuggestions(Array.isArray(results) ? results : []);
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
    }, [isOpen, userTypedHsnCode, hsnQueryOverride, hsnCode]);

    // Mutation: Create product with instant catalog cache injection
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
                batch_number: prod?.batch_number || variables?.batch_number || '',
                mrp: parseFloat(prod?.mrp ?? variables?.mrp ?? 0) || 0,
                discount_percentage: parseFloat(prod?.discount_percentage ?? variables?.discount_percentage ?? 0) || 0,
                discount: parseFloat(prod?.discount ?? variables?.discount ?? 0) || 0,
                status: prod?.status || variables?.status || 'active',
                damaged_stock: parseFloat(prod?.damaged_stock ?? variables?.damaged_stock ?? 0) || 0,
                expired_stock: parseFloat(prod?.expired_stock ?? variables?.expired_stock ?? 0) || 0,
                expiry_date: prod?.expiry_date || variables?.expiry_date || null,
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
                hsnCode: prod?.hsn_code || variables?.hsn_code || variables?.hsnCode || '',
                image_url: prod?.image_url || variables?.image_url || variables?.imageUrl || null,
                imageUrl: prod?.image_url || variables?.image_url || variables?.imageUrl || null,
                image: prod?.image || prod?.image_url || variables?.image_url || null
            };

            // Requirement 4: Instant Update - push new product into active POS catalogue state
            queryClient.setQueriesData({ queryKey: ['pos-catalog'] }, (old) => {
                if (!Array.isArray(old)) return old;
                const exists = old.some(item => (formattedProduct.id && item.id === formattedProduct.id) || (formattedProduct.sku && item.sku === formattedProduct.sku));
                if (exists) {
                    return old.map(item => ((formattedProduct.id && item.id === formattedProduct.id) || (formattedProduct.sku && item.sku === formattedProduct.sku)) ? { ...item, ...formattedProduct } : item);
                }
                return [formattedProduct, ...old];
            });

            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['product-categories'] });

            if (onSuccess) {
                onSuccess(formattedProduct);
            }
            if (onClose) {
                onClose();
            }
        },
        onError: (err) => {
            console.error('Product addition error:', err);
            const msg = err?.response?.data?.message || err?.data?.message || err?.message || 'Could not add product. Please check input fields.';
            setSubmitError(msg);
            if (String(msg).toLowerCase().includes('barcode')) {
                setBarcodeError(msg);
            }
        }
    });

    // Mutation: Update existing product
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
        onSuccess: (resData, variables) => {
            const updated = variables?.data;
            if (updated) {
                queryClient.setQueriesData({ queryKey: ['pos-catalog'] }, (old) => {
                    if (!Array.isArray(old)) return old;
                    return old.map(item => (item.id === variables.id ? { ...item, ...updated } : item));
                });
            }
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['product-categories'] });
            if (onSuccess) {
                onSuccess(variables?.data);
            }
            if (onClose) {
                onClose();
            }
        },
        onError: (err) => {
            console.error('Error updating product:', err);
            const serverMsg = err?.response?.data?.message || err?.data?.message || err?.response?.data?.error?.message || err?.message;
            const msg = serverMsg || 'Could not update product. Please check input fields.';
            setSubmitError(msg);
            if (String(msg).toLowerCase().includes('barcode')) {
                setBarcodeError(msg);
            }
        }
    });

    const isSubmitting = createProductMutation.isPending || updateProductMutation.isPending;

    const handleSubmit = (e) => {
        e.preventDefault();
        setCategoryError('');
        setBarcodeError('');
        setSubmitError('');

        if (isCustomCategory && !(category || '').trim()) {
            const msg = "Please enter a custom category name or click 'List' to choose from existing categories.";
            setCategoryError(msg);
            setSubmitError(msg);
            return;
        }

        // 1. Numeric Parsing for Tax Rate:
        // The GST dropdown value "0% GST", "18% GST", etc. must be parsed into a clean numeric value:
        const parsedTax = parseFloat(taxRate.replace(/[^0-9.]/g, ''));
        const cleanTax = isNaN(parsedTax) ? 18 : parsedTax;

        // 2. Sanitize Opening Stock for Unlimited Product:
        // When isUnlimited is active, set openingStock: 999999 and isUnlimited: true (do NOT pass UI display strings like ~ Unlimited).
        const cleanOpeningStock = isUnlimited
            ? 999999
            : (parseFloat(String(openingStock).replace(/[^0-9.]/g, '')) || 0);

        // 3. Fallback Values for Required Attributes:
        // Ensure category, unit, sku, barcode, and hsnCode fall back to standard defaults if left empty
        const defaultCategory = (category || '').trim() || 'General';
        const defaultUnit = (unit || '').trim() || 'PCS';
        const defaultSku = (sku || '').trim() || null;
        const defaultBarcode = (barcode || '').trim() || null;

        const editingOriginalBarcode = (editingProduct?.barcode || '').trim().toLowerCase();
        const isBarcodeChanged = !editingProduct || ((defaultBarcode || '').toLowerCase() !== editingOriginalBarcode);

        if (defaultBarcode && isBarcodeChanged) {
            const normalizedTarget = defaultBarcode.toLowerCase();
            const posCatalog = queryClient.getQueryData(['pos-catalog']) || [];
            const cachedProducts = queryClient.getQueryData(['products']) || [];
            const cachedInv = queryClient.getQueryData(['inventory']) || [];
            const cachedStocks = queryClient.getQueryData(['stocks']) || [];
            const allCached = [
                ...(Array.isArray(posCatalog) ? posCatalog : []),
                ...(Array.isArray(cachedProducts) ? cachedProducts : []),
                ...(Array.isArray(cachedInv) ? cachedInv : []),
                ...(Array.isArray(cachedStocks) ? cachedStocks : [])
            ];
            const editingId = editingProduct?.id !== undefined && editingProduct?.id !== null
                ? String(editingProduct.id).replace(/^(stk|prod|inv)[_-]/i, '').trim()
                : null;
            const duplicate = allCached.find(item => {
                const itemBc = (item?.barcode || '').trim().toLowerCase();
                if (!itemBc || itemBc !== normalizedTarget) return false;
                if (editingId) {
                    const itemId = item?.id !== undefined && item?.id !== null
                        ? String(item.id).replace(/^(stk|prod|inv)[_-]/i, '').trim()
                        : null;
                    if (itemId && itemId === editingId) return false;
                }
                return true;
            });
            if (duplicate) {
                const dupName = duplicate.name || duplicate.product_name || 'another product';
                const msg = `Barcode "${defaultBarcode}" is already used by "${dupName}". Please enter a unique barcode.`;
                setBarcodeError(msg);
                setSubmitError(msg);
                return;
            }
        }
        const defaultHsnCode = (hsnCode || '').trim() || (hsnSuggestions.length > 0 ? (hsnSuggestions[0].hsnCode || hsnSuggestions[0].hsn_code) : '');

        const sPrice = parseFloat(sellingPrice) || 0;
        const parsedMrp = parseFloat(mrp) || 0;
        const computedDiscount = discountPercent !== '' && !isNaN(parseFloat(discountPercent))
            ? parseFloat(discountPercent)
            : (parsedMrp > sPrice && sPrice > 0 ? Math.round(((parsedMrp - sPrice) / parsedMrp) * 100) : 0);
        const resolvedWarehouse = (dbWarehouses && dbWarehouses.length > 0 ? (dbWarehouses[0].id || dbWarehouses[0].name) : null) || 'Main Godown';

        const payload = {
            name: name.trim(),
            product_name: name.trim(),
            sku: defaultSku,
            barcode: defaultBarcode,
            batch_number: batchNumber.trim() || null,
            mrp: parsedMrp > 0 ? parsedMrp : sPrice,
            discount_percentage: computedDiscount,
            discount: computedDiscount,
            status: itemCondition === 'normal' ? 'active' : itemCondition,
            damaged_stock: itemCondition === 'damaged' ? (cleanOpeningStock > 0 ? cleanOpeningStock : 1) : 0,
            expired_stock: itemCondition === 'expired' ? (cleanOpeningStock > 0 ? cleanOpeningStock : 1) : 0,
            expiry_date: expiryDate || null,
            category: defaultCategory,
            category_name: defaultCategory,
            unit: defaultUnit,
            primary_unit: defaultUnit,
            is_weighted: isWeighted ? 1 : 0,
            sold_by_weight: Boolean(isWeighted),
            openingStock: cleanOpeningStock,
            opening_stock: cleanOpeningStock,
            quantity: cleanOpeningStock,
            stock: cleanOpeningStock,
            isUnlimited: Boolean(isUnlimited),
            is_unlimited: Boolean(isUnlimited),
            purchase_price: sPrice * 0.7,
            selling_price: sPrice,
            price: sPrice,
            unit_price: sPrice,
            cost_price: sPrice * 0.7,
            tax_percentage: cleanTax,
            taxRate: cleanTax,
            tax_rate: cleanTax,
            gst_percentage: cleanTax,
            hsn_code: defaultHsnCode,
            hsnCode: defaultHsnCode,
            hsn: defaultHsnCode,
            hsn_sac: defaultHsnCode,
            image_url: imageUrl || null,
            imageUrl: imageUrl || null,
            image: imageUrl || null,
            warehouse_id: resolvedWarehouse,
            warehouse: resolvedWarehouse,
            location: resolvedWarehouse
        };

        if (editingProduct) {
            updateProductMutation.mutate({ id: editingProduct.id, data: payload, source: editingProduct.source });
        } else {
            createProductMutation.mutate(payload);
        }
    };

    if (!isOpen) return null;

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '1rem' }}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                style={{ background: 'white', width: '100%', maxWidth: '460px', maxHeight: '92vh', overflowY: 'auto', borderRadius: '24px', padding: '1.75rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ padding: '8px', borderRadius: '10px', background: '#ECFDF5', color: '#10B981' }}>
                            <Plus size={20} strokeWidth={3} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#0F172A' }}>{editingProduct ? 'Edit Product' : 'Quick Register Item'}</h3>
                            <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B', fontWeight: 500 }}>{editingProduct ? 'Update product details in POS catalog' : 'Instantly list new products in POS catalog'}</p>
                        </div>
                    </div>
                    <button onClick={onClose} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B', display: 'flex', alignItems: 'center' }}><X size={18} /></button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Item Name *</label>
                        <input
                            required
                            type="text"
                            value={name}
                            onChange={(e) => {
                                const val = e.target.value;
                                setName(val);
                                setUserTypedHsnCode(false);
                                if (!val.trim()) {
                                    setHsnCode('');
                                    setHsnInfoDescription('');
                                    setHsnSuggestions([]);
                                    setShowHsnDropdown(false);
                                    setHsnQueryOverride('');
                                    setIsAutoSuggestedHsn(false);
                                    lastSuggestedNameRef.current = '';
                                }
                            }}
                            style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600 }}
                            placeholder="e.g. Tomato / Rice / Milk"
                        />
                    </div>

                    {/* Product Picture Upload */}
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                <ImageIcon size={13} color="#10B981" />
                                <span>Product Picture</span>
                            </label>
                            <span style={{ fontSize: '0.66rem', color: '#94A3B8', fontWeight: '600' }}>
                                Optional (PNG, JPG, WEBP)
                            </span>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={handleImageUpload}
                        />

                        {imageUrl ? (
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '8px 12px',
                                borderRadius: '12px',
                                background: '#F8FAFC',
                                border: '1.5px solid #E2E8F0'
                            }}>
                                <div style={{
                                    width: '52px',
                                    height: '52px',
                                    borderRadius: '10px',
                                    overflow: 'hidden',
                                    border: '1px solid #CBD5E1',
                                    background: '#FFFFFF',
                                    flexShrink: 0
                                }}>
                                    <img
                                        src={imageUrl}
                                        alt="Product preview"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10B981', display: 'inline-block' }}></span>
                                        Picture Attached
                                    </div>
                                    <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '1px' }}>
                                        Displayed when picture mode is ON
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        style={{
                                            border: '1px solid #CBD5E1',
                                            background: '#FFFFFF',
                                            color: '#334155',
                                            borderRadius: '8px',
                                            padding: '5px 10px',
                                            fontSize: '0.72rem',
                                            fontWeight: '750',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Change
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setImageUrl('')}
                                        title="Remove photo"
                                        style={{
                                            border: 'none',
                                            background: '#FEE2E2',
                                            color: '#EF4444',
                                            borderRadius: '8px',
                                            padding: '6px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                style={{
                                    border: '1.5px dashed #CBD5E1',
                                    borderRadius: '12px',
                                    padding: '10px 14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    background: '#F8FAFC',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.borderColor = '#10B981';
                                    e.currentTarget.style.background = '#F0FDF4';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.borderColor = '#CBD5E1';
                                    e.currentTarget.style.background = '#F8FAFC';
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <div style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        background: '#E2E8F0',
                                        color: '#64748B',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <Upload size={16} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1E293B' }}>
                                            {isUploadingImage ? 'Loading picture...' : 'Upload Product Picture'}
                                        </div>
                                        <div style={{ fontSize: '0.66rem', color: '#64748B' }}>
                                            Photo thumbnail for POS cards & customer view
                                        </div>
                                    </div>
                                </div>
                                <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: '800',
                                    color: '#059669',
                                    background: '#ECFDF5',
                                    border: '1px solid #A7F3D0',
                                    padding: '3px 8px',
                                    borderRadius: '6px'
                                }}>
                                    + Add Picture
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Sold by Weight / Loose Bulk Item toggle */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: isWeighted ? '#ECFDF5' : '#F8FAFC', padding: '0.65rem 0.85rem', borderRadius: '12px', border: isWeighted ? '1px solid #A7F3D0' : '1px solid #E2E8F0', transition: 'all 0.2s' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '1.15rem' }}>⚖️</span>
                            <div>
                                <div style={{ fontSize: '0.8rem', fontWeight: '850', color: isWeighted ? '#065F46' : '#1E293B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                    Sold by Weight / Loose Commodity
                                    {isWeighted && <span style={{ fontSize: '0.65rem', background: '#10B981', color: 'white', padding: '1px 5px', borderRadius: '4px', textTransform: 'uppercase' }}>Active</span>}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: isWeighted ? '#047857' : '#64748B' }}>
                                    For Dhal, Rice, Flour, Grains, Sugar, Vegetables where price is decided per KG and bag is weighed
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const nextState = !isWeighted;
                                setIsWeighted(nextState);
                                if (nextState && (unit === 'PCS' || !unit)) {
                                    setUnit('KG');
                                }
                            }}
                            style={{
                                width: '38px',
                                height: '22px',
                                borderRadius: '11px',
                                background: isWeighted ? '#10B981' : '#CBD5E1',
                                border: 'none',
                                position: 'relative',
                                cursor: 'pointer',
                                transition: 'background-color 0.2s',
                                padding: 0
                            }}
                        >
                            <span style={{
                                position: 'absolute',
                                top: '3px',
                                left: isWeighted ? '19px' : '3px',
                                width: '16px',
                                height: '16px',
                                borderRadius: '50%',
                                background: '#FFFFFF',
                                transition: 'left 0.2s',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                            }} />
                        </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                {isWeighted ? `Price per ${unit || 'KG'} (${currency.symbol}) *` : `Selling Price (${currency.symbol}) *`}
                            </label>
                            <input
                                required
                                type="number"
                                min="0.01"
                                step="any"
                                value={sellingPrice}
                                onChange={(e) => {
                                    setSellingPrice(e.target.value);
                                    setSellingPriceError('');
                                }}
                                style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: sellingPriceError ? '1px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}
                                placeholder={isWeighted ? "e.g. 120 / KG" : "0"}
                            />
                            {sellingPriceError && (
                                <span style={{ display: 'block', color: '#EF4444', fontSize: '0.7rem', marginTop: '4px', fontWeight: 600 }}>{sellingPriceError}</span>
                            )}
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Unit *</label>
                            <select
                                value={unit || 'PCS'}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setUnit(val);
                                    if (['KG', 'GRAM', 'LITRE', 'ML'].includes(val)) {
                                        setIsWeighted(true);
                                    }
                                }}
                                style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', outline: 'none', fontSize: '0.85rem', fontWeight: 700 }}
                            >
                                <option value="PCS">PCS (Pieces)</option>
                                <option value="KG">KG (Kilogram)</option>
                                <option value="GRAM">GRAM (g)</option>
                                <option value="LITRE">LITRE (L)</option>
                                <option value="ML">ML (Millilitre)</option>
                                <option value="DOZEN">DOZEN</option>
                                <option value="BOX">BOX</option>
                                <option value="PACK">PACK</option>
                                <option value="QUANTITY">QUANTITY</option>
                            </select>
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Opening Stock *</label>
                            {isUnlimited ? (
                                <div style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1.5px dashed #3B82F6', background: '#EFF6FF', color: '#1D4ED8', fontSize: '0.75rem', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span>∞ Unlimited</span>
                                    <span style={{ fontSize: '0.65rem', background: '#DBEAFE', color: '#1E40AF', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>999999</span>
                                </div>
                            ) : (
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={openingStock}
                                    onChange={(e) => setOpeningStock(e.target.value)}
                                    style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}
                                    placeholder="Qty left"
                                />
                            )}
                        </div>
                    </div>

                    {/* Unlimited Product toggle */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#F8FAFC', padding: '0.6rem 0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '1.1rem' }}>♾️</span>
                            <div>
                                <div style={{ fontSize: '0.78rem', fontWeight: '800', color: '#1E293B' }}>Unlimited Product</div>
                                <div style={{ fontSize: '0.68rem', color: '#64748B' }}>Never trigger out of stock warnings</div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const nextState = !isUnlimited;
                                setIsUnlimited(nextState);
                                setOpeningStock(nextState ? '999999' : '');
                            }}
                            style={{
                                border: isUnlimited ? '1px solid #2563EB' : '1px solid #CBD5E1',
                                background: isUnlimited ? '#EFF6FF' : 'white',
                                color: isUnlimited ? '#1D4ED8' : '#64748B',
                                fontWeight: '800',
                                fontSize: '0.72rem',
                                padding: '0.3rem 0.65rem',
                                borderRadius: '8px',
                                cursor: 'pointer'
                            }}
                        >
                            {isUnlimited ? 'ACTIVE' : 'OFF'}
                        </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                <label style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                    Category
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (isCustomCategory) {
                                            handleSwitchToList();
                                        } else {
                                            setCategoryError('');
                                            setIsCustomCategory(true);
                                            setCategory('');
                                        }
                                    }}
                                    style={{
                                        border: 'none',
                                        background: 'none',
                                        color: '#2563EB',
                                        fontSize: '0.68rem',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        padding: '0 2px'
                                    }}
                                >
                                    {isCustomCategory ? 'Select from list' : '+ Custom'}
                                </button>
                            </div>

                            {isCustomCategory ? (
                                <div>
                                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                        <input
                                            type="text"
                                            autoFocus
                                            value={category}
                                            onChange={(e) => {
                                                setCategory(e.target.value);
                                                if (categoryError) setCategoryError('');
                                                if (submitError) setSubmitError('');
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Escape') {
                                                    handleSwitchToList();
                                                } else if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    if ((category || '').trim()) {
                                                        handleSwitchToList();
                                                    } else {
                                                        setCategoryError("Please enter a custom category name or click 'List' to choose from existing categories.");
                                                    }
                                                }
                                            }}
                                            style={{
                                                width: '100%',
                                                padding: '0.75rem 3rem 0.75rem 0.75rem',
                                                boxSizing: 'border-box',
                                                borderRadius: '12px',
                                                border: categoryError ? '1.5px solid #EF4444' : '1.5px solid #2563EB',
                                                background: categoryError ? '#FEF2F2' : '#F8FAFC',
                                                outline: 'none',
                                                fontSize: '0.85rem',
                                                fontWeight: 700,
                                                color: '#0F172A'
                                            }}
                                            placeholder="Enter category name"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleSwitchToList}
                                            title="Switch back to list"
                                            style={{
                                                position: 'absolute',
                                                right: '6px',
                                                background: '#E2E8F0',
                                                border: 'none',
                                                borderRadius: '8px',
                                                padding: '0.25rem 0.45rem',
                                                fontSize: '0.68rem',
                                                fontWeight: 800,
                                                color: '#475569',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            List
                                        </button>
                                    </div>
                                    {categoryError && (
                                        <span style={{ display: 'block', color: '#EF4444', fontSize: '0.7rem', marginTop: '4px', fontWeight: 600 }}>
                                            {categoryError}
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <select
                                    value={availableCategories.includes(category) ? category : (category || 'General')}
                                    onChange={(e) => {
                                        if (e.target.value === '__CUSTOM__') {
                                            setIsCustomCategory(true);
                                            setCategory('');
                                        } else {
                                            setCategory(e.target.value);
                                        }
                                    }}
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        boxSizing: 'border-box',
                                        borderRadius: '12px',
                                        border: '1px solid #E2E8F0',
                                        background: 'white',
                                        outline: 'none',
                                        fontSize: '0.85rem',
                                        fontWeight: 700,
                                        color: '#0F172A',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {availableCategories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                    <option value="__CUSTOM__" style={{ fontWeight: 800, color: '#2563EB' }}>
                                        + Add Custom Category...
                                    </option>
                                </select>
                            )}
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Tax (GST %)</label>
                            <select
                                value={taxRate}
                                onChange={(e) => setTaxRate(e.target.value)}
                                style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', outline: 'none', fontSize: '0.85rem', fontWeight: 700 }}
                            >
                                <option value="0% GST">0% GST</option>
                                <option value="5% GST">5% GST</option>
                                <option value="12% GST">12% GST</option>
                                <option value="18% GST">18% GST</option>
                                <option value="28% GST">28% GST</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                    <Barcode size={13} color="#059669" /> Barcode
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBarcode(generateEan13Barcode());
                                        if (barcodeError) setBarcodeError('');
                                        if (submitError) setSubmitError('');
                                    }}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '2px 8px',
                                        borderRadius: '6px',
                                        border: '1px solid #A7F3D0',
                                        background: '#ECFDF5',
                                        color: '#047857',
                                        fontSize: '0.68rem',
                                        fontWeight: '800',
                                        cursor: 'pointer'
                                    }}
                                    title="Generate valid EAN-13 barcode"
                                >
                                    <RefreshCw size={10} /> Generate
                                </button>
                            </div>
                            <input
                                type="text"
                                placeholder="Scan, enter, or click Generate"
                                value={barcode}
                                onChange={(e) => {
                                    setBarcode(e.target.value);
                                    if (barcodeError) setBarcodeError('');
                                    if (submitError) setSubmitError('');
                                }}
                                style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: barcodeError ? '1.5px solid #EF4444' : '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', fontWeight: 600, background: barcodeError ? '#FEF2F2' : 'white' }}
                            />
                            {barcodeError && (
                                <span style={{ display: 'block', color: '#EF4444', fontSize: '0.7rem', marginTop: '4px', fontWeight: 600 }}>
                                    {barcodeError}
                                </span>
                            )}
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>SKU Code (Optional)</label>
                            <input
                                type="text"
                                placeholder="Enter SKU code"
                                value={sku}
                                onChange={(e) => setSku(e.target.value)}
                                style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', fontWeight: 600, background: 'white' }}
                            />
                        </div>
                    </div>

                    {/* Textile / Retail Barcode Details: Batch, MRP, Discount & Condition */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Batch No</label>
                            <input
                                type="text"
                                placeholder="e.g. B-2026-01"
                                value={batchNumber}
                                onChange={(e) => setBatchNumber(e.target.value)}
                                style={{ width: '100%', padding: '0.7rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.82rem', fontWeight: 600, background: 'white' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>MRP ({currency?.symbol || '₹'})</label>
                            <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="Original MRP"
                                value={mrp}
                                onChange={(e) => {
                                    const nextMrp = e.target.value;
                                    setMrp(nextMrp);
                                    const mVal = parseFloat(nextMrp) || 0;
                                    const sVal = parseFloat(sellingPrice) || 0;
                                    if (mVal > sVal && sVal > 0) {
                                        setDiscountPercent(String(Math.round(((mVal - sVal) / mVal) * 100)));
                                    }
                                }}
                                style={{ width: '100%', padding: '0.7rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.82rem', fontWeight: 600, background: 'white' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                <Tag size={11} color="#059669" /> Discount (%)
                            </label>
                            <input
                                type="number"
                                min="0"
                                max="99"
                                step="any"
                                placeholder="e.g. 15"
                                value={discountPercent}
                                onChange={(e) => {
                                    const nextDisc = e.target.value;
                                    setDiscountPercent(nextDisc);
                                    const dVal = parseFloat(nextDisc) || 0;
                                    const mVal = parseFloat(mrp) || 0;
                                    if (mVal > 0 && dVal >= 0 && dVal < 100) {
                                        setSellingPrice(String((mVal * (1 - dVal / 100)).toFixed(2)));
                                    }
                                }}
                                style={{ width: '100%', padding: '0.7rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.82rem', fontWeight: 600, background: 'white' }}
                            />
                        </div>
                    </div>

                    {/* Barcode Condition Status (Normal / Damaged / Expired) */}
                    <div style={{ display: 'grid', gridTemplateColumns: itemCondition === 'expired' ? '1.3fr 1fr' : '1fr', gap: '0.75rem', alignItems: 'end' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                Item &amp; Barcode Condition
                            </label>
                            <div style={{ display: 'flex', gap: '6px' }}>
                                {[
                                    { id: 'normal', label: 'Normal', bg: '#ECFDF5', color: '#047857', border: '#10B981' },
                                    { id: 'damaged', label: 'Damaged', bg: '#FEF2F2', color: '#B91C1C', border: '#EF4444' },
                                    { id: 'expired', label: 'Expired', bg: '#FFFBEB', color: '#B45309', border: '#F59E0B' }
                                ].map((cond) => {
                                    const active = itemCondition === cond.id;
                                    return (
                                        <button
                                            key={cond.id}
                                            type="button"
                                            onClick={() => setItemCondition(cond.id)}
                                            style={{
                                                flex: 1,
                                                padding: '0.55rem 0.5rem',
                                                borderRadius: '10px',
                                                border: active ? `1.5px solid ${cond.border}` : '1px solid #E2E8F0',
                                                background: active ? cond.bg : '#FFFFFF',
                                                color: active ? cond.color : '#64748B',
                                                fontSize: '0.78rem',
                                                fontWeight: '800',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {cond.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        {itemCondition === 'expired' && (
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#B45309', marginBottom: '4px', textTransform: 'uppercase' }}>Expiry Date</label>
                                <input
                                    type="date"
                                    value={expiryDate}
                                    onChange={(e) => setExpiryDate(e.target.value)}
                                    style={{ width: '100%', padding: '0.55rem 0.7rem', boxSizing: 'border-box', borderRadius: '10px', border: '1px solid #FCD34D', outline: 'none', fontSize: '0.8rem', fontWeight: 600, background: '#FFFBEB' }}
                                />
                            </div>
                        )}
                    </div>

                    {/* Live Scannable Textile Barcode Tag Preview */}
                    {barcode && (() => {
                        const sVal = parseFloat(sellingPrice) || 0;
                        const mVal = parseFloat(mrp) || 0;
                        const dVal = discountPercent !== '' ? parseFloat(discountPercent) || 0 : (mVal > sVal && sVal > 0 ? Math.round(((mVal - sVal) / mVal) * 100) : 0);
                        const isCondAlert = itemCondition === 'damaged' || itemCondition === 'expired';
                        return (
                            <div style={{
                                background: '#FFFFFF',
                                borderRadius: '14px',
                                border: itemCondition === 'damaged'
                                    ? '2px solid #EF4444'
                                    : itemCondition === 'expired'
                                        ? '2px solid #F59E0B'
                                        : '1.5px solid #A7F3D0',
                                padding: '0.85rem 1rem',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.35rem',
                                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)'
                            }}>
                                {isCondAlert && (
                                    <div style={{
                                        width: '100%',
                                        textAlign: 'center',
                                        padding: '3px 8px',
                                        borderRadius: '6px',
                                        background: itemCondition === 'damaged' ? '#FEF2F2' : '#FFFBEB',
                                        color: itemCondition === 'damaged' ? '#B91C1C' : '#B45309',
                                        border: `1px solid ${itemCondition === 'damaged' ? '#FCA5A5' : '#FCD34D'}`,
                                        fontSize: '0.72rem',
                                        fontWeight: '900',
                                        letterSpacing: '0.06em',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '5px'
                                    }}>
                                        <AlertTriangle size={12} />
                                        {itemCondition === 'damaged' ? 'DAMAGED ITEM' : 'EXPIRED ITEM'}
                                    </div>
                                )}
                                <div style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', textAlign: 'center' }}>
                                    {name.trim() || 'Product Name'}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center', alignItems: 'center', fontSize: '0.72rem', color: '#475569', fontWeight: '700' }}>
                                    <span>{category || 'General'}</span>
                                    {batchNumber && <span>• Batch: {batchNumber}</span>}
                                    {sku && <span>• SKU: {sku}</span>}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                    {mVal > sVal && sVal > 0 && (
                                        <span style={{ textDecoration: 'line-through', color: '#94A3B8', fontSize: '0.78rem', fontWeight: '700' }}>
                                            {currency?.symbol || '₹'}{mVal}
                                        </span>
                                    )}
                                    <span style={{ fontSize: '0.95rem', fontWeight: '900', color: '#064E3B' }}>
                                        {currency?.symbol || '₹'}{sVal}
                                    </span>
                                    {dVal > 0 && (
                                        <span style={{
                                            background: '#DCFCE7',
                                            color: '#15803D',
                                            border: '1px solid #86EFAC',
                                            padding: '1px 7px',
                                            borderRadius: '999px',
                                            fontSize: '0.7rem',
                                            fontWeight: '900'
                                        }}>
                                            {dVal}% OFF
                                        </span>
                                    )}
                                </div>
                                <ProductBarcodeGraphic value={barcode} width={1.5} height={42} fontSize={10} />
                            </div>
                        );
                    })()}
                        <div style={{ position: 'relative' }} ref={hsnContainerRef}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>HSN / SAC Code</label>
                                {isHsnLoading && <span style={{ fontSize: '0.65rem', color: '#10B981', fontWeight: '600' }}>Suggesting...</span>}
                            </div>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type="text"
                                    value={hsnCode}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setHsnCode(val);
                                        setHsnQueryOverride(val);
                                        setUserTypedHsnCode(true);
                                        setIsAutoSuggestedHsn(false);
                                        setShowHsnInfoPopover(false);
                                    }}
                                    onFocus={() => {
                                        setShowHsnDropdown(true);
                                        const q = (hsnQueryOverride || hsnCode || name || '').trim();
                                        if (q.length >= 2 && hsnSuggestions.length === 0) {
                                            setIsHsnLoading(true);
                                            setHasSearchedHsn(true);
                                            hsnService.searchHSN(q)
                                                .then(res => setHsnSuggestions(Array.isArray(res) ? res : []))
                                                .catch(() => setHsnSuggestions([]))
                                                .finally(() => setIsHsnLoading(false));
                                        }
                                    }}
                                    style={{ width: '100%', padding: '0.75rem', paddingRight: '2.25rem', boxSizing: 'border-box', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600 }}
                                    placeholder="e.g. 1006 / 7108 / 8517"
                                />

                                {/* Info ⓘ Icon inside input aligned to far right */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (showHsnInfoPopover) {
                                            setShowHsnInfoPopover(false);
                                        } else {
                                            fetchAndShowHsnDescription(hsnCode);
                                        }
                                    }}
                                    style={{
                                        position: 'absolute',
                                        right: '10px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        border: 'none',
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        color: '#047857',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: '2px',
                                        borderRadius: '50%',
                                        zIndex: 10
                                    }}
                                    title="View HSN/SAC Description"
                                >
                                    <Info size={16} color="#047857" />
                                </button>

                                {/* HSN Info Popover / Tooltip */}
                                {showHsnInfoPopover && (
                                    <div style={{
                                        position: 'absolute',
                                        bottom: '100%',
                                        right: 0,
                                        width: '280px',
                                        zIndex: 1300,
                                        marginBottom: '6px',
                                        background: '#1E293B',
                                        color: 'white',
                                        borderRadius: '14px',
                                        padding: '0.85rem 1rem',
                                        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2), 0 8px 10px -6px rgba(0,0,0,0.2)',
                                        fontSize: '0.8rem',
                                        lineHeight: '1.4'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', borderBottom: '1px solid #334155', paddingBottom: '0.3rem' }}>
                                            <span style={{ fontWeight: '800', fontSize: '0.75rem', color: '#38BDF8', textTransform: 'uppercase' }}>
                                                HSN {hsnCode ? hsnCode : ''} Details
                                            </span>
                                            <button type="button" onClick={() => setShowHsnInfoPopover(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}>
                                                <X size={14} />
                                            </button>
                                        </div>
                                        {isHsnInfoLoading ? (
                                            <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>Loading description...</div>
                                        ) : (
                                            <div style={{ maxHeight: '140px', overflowY: 'auto', color: '#F1F5F9', wordBreak: 'break-word' }}>
                                                {hsnInfoDescription || 'No HSN/SAC description available for this code.'}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* HSN Suggestions Dropdown */}
                            {showHsnDropdown && (
                                <div style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 0,
                                    right: 0,
                                    zIndex: 1300,
                                    marginTop: '6px',
                                    background: 'white',
                                    borderRadius: '16px',
                                    border: '1px solid #E2E8F0',
                                    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                    maxHeight: '200px',
                                    overflowY: 'auto',
                                    padding: '0.5rem'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.6rem', borderBottom: '1px solid #F1F5F9' }}>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>
                                            {name ? `Suggested for "${name}"` : 'HSN/SAC Suggestions'}
                                        </span>
                                        <button type="button" onClick={() => setShowHsnDropdown(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8', padding: '2px' }}><X size={14} /></button>
                                    </div>

                                    {isHsnLoading && (
                                        <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748B' }}>Searching master catalog...</div>
                                    )}

                                    {!isHsnLoading && hsnSuggestions.length === 0 && hasSearchedHsn && (
                                        <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.8rem', color: '#94A3B8' }}>No matching HSN found</div>
                                    )}

                                    {!isHsnLoading && hsnSuggestions.map((item, idx) => (
                                        <div
                                            key={idx}
                                            onClick={() => {
                                                setHsnCode(item.hsnCode);
                                                setHsnQueryOverride('');
                                                setUserTypedHsnCode(false);
                                                setIsAutoSuggestedHsn(true);
                                                setShowHsnDropdown(false);
                                                setHsnInfoDescription(item.description);
                                                lastSuggestedNameRef.current = (name || '').trim();
                                            }}
                                            style={{
                                                padding: '0.6rem 0.75rem',
                                                borderRadius: '10px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                transition: 'background 0.15s ease',
                                                borderBottom: idx < hsnSuggestions.length - 1 ? '1px solid #F8FAFC' : 'none'
                                            }}
                                            onMouseEnter={(e) => e.currentTarget.style.background = '#ECFDF5'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                        >
                                            <div style={{ flex: 1, paddingRight: '0.5rem', overflow: 'hidden' }}>
                                                <div style={{ fontWeight: '850', fontSize: '0.85rem', color: '#047857' }}>
                                                    {item.hsnCode}
                                                    {hsnCode === item.hsnCode && (
                                                        <span style={{ marginLeft: '6px', fontSize: '0.65rem', background: '#DCFCE7', color: '#166534', padding: '1px 5px', borderRadius: '4px' }}>
                                                            Selected
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.description}</div>
                                            </div>
                                            <button
                                                type="button"
                                                style={{
                                                    border: 'none',
                                                    background: '#ECFDF5',
                                                    color: '#047857',
                                                    fontWeight: '700',
                                                    fontSize: '0.75rem',
                                                    padding: '0.35rem 0.65rem',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    flexShrink: 0
                                                }}
                                            >
                                                Select
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                    {submitError && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '10px',
                            background: '#FEF2F2',
                            border: '1px solid #FCA5A5',
                            color: '#B91C1C',
                            fontSize: '0.78rem',
                            fontWeight: 700
                        }}>
                            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                            <span>{submitError}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        style={{
                            marginTop: '0.5rem',
                            padding: '0.85rem',
                            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '14px',
                            fontWeight: '800',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            boxShadow: '0 4px 15px rgba(16, 185, 129, 0.2)',
                            opacity: isSubmitting ? 0.7 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem'
                        }}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="animate-spin" size={16} />
                                {editingProduct ? 'Updating...' : 'Registering...'}
                            </>
                        ) : (
                            editingProduct ? 'Save Changes' : 'Add to POS & List'
                        )}
                    </button>
                </form>
            </motion.div>
        </div>
    );
};

export default QuickRegisterItemModal;

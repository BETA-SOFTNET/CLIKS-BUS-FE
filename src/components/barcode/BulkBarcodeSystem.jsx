import React, { useState, useMemo, useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
    Printer,
    Download,
    Search,
    CheckSquare,
    Square,
    Layers,
    Settings2,
    Eye,
    FileText,
    Package,
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    Tag,
    CheckCircle2
} from 'lucide-react';

const MM_TO_PT = 2.83464567;

const SHEET_PRESETS = [
    {
        id: 'a4_24',
        label: 'A4 Sheet (3 × 8 = 24 labels)',
        paperMode: 'a4',
        paperWidthMm: 210,
        paperHeightMm: 297,
        cols: 3,
        rows: 8,
        stickerWidthMm: 63.5,
        stickerHeightMm: 33.9,
        marginTopMm: 12,
        marginLeftMm: 7,
        gapXMm: 2.5,
        gapYMm: 0
    },
    {
        id: 'a4_40',
        label: 'A4 Sheet (4 × 10 = 40 labels)',
        paperMode: 'a4',
        paperWidthMm: 210,
        paperHeightMm: 297,
        cols: 4,
        rows: 10,
        stickerWidthMm: 48.5,
        stickerHeightMm: 25.4,
        marginTopMm: 21,
        marginLeftMm: 4,
        gapXMm: 2.5,
        gapYMm: 0
    },
    {
        id: 'thermal_50x25',
        label: 'Thermal Label (50 × 25 mm)',
        paperMode: 'custom',
        paperWidthMm: 50,
        paperHeightMm: 25,
        cols: 1,
        rows: 1,
        stickerWidthMm: 48,
        stickerHeightMm: 23,
        marginTopMm: 1,
        marginLeftMm: 1,
        gapXMm: 0,
        gapYMm: 0
    },
    {
        id: 'thermal_100x50',
        label: 'Thermal Label (100 × 50 mm)',
        paperMode: 'custom',
        paperWidthMm: 100,
        paperHeightMm: 50,
        cols: 1,
        rows: 1,
        stickerWidthMm: 96,
        stickerHeightMm: 46,
        marginTopMm: 2,
        marginLeftMm: 2,
        gapXMm: 0,
        gapYMm: 0
    },
    {
        id: 'custom',
        label: 'Custom Paper & Sticker Size',
        paperMode: 'custom',
        paperWidthMm: 210,
        paperHeightMm: 297,
        cols: 3,
        rows: 8,
        stickerWidthMm: 60,
        stickerHeightMm: 30,
        marginTopMm: 10,
        marginLeftMm: 10,
        gapXMm: 4,
        gapYMm: 4
    }
];

const getExistingBarcode = (product) => {
    if (!product) return '';
    return String(product.barcode || '').trim();
};

const getProductSku = (product) => {
    if (!product) return '';
    return String(product.sku || product.code || `ID-${product.id || ''}`).trim();
};

const getProductName = (product) => {
    if (!product) return '';
    return String(product.name || product.title || product.product_name || product.item_name || 'Unnamed Product').trim();
};

const getProductAttributesText = (product) => {
    if (!product) return '';
    const raw = product.attributes;
    if (!raw) return '';
    try {
        const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(arr) && arr.length > 0) {
            return arr
                .filter(a => a && (a.key || a.name) && a.value)
                .map(a => `${a.key || a.name}: ${a.value}`)
                .join(' • ');
        }
    } catch {}
    return '';
};

const hexToRgbTuple = (hex, fallback = [0, 0, 0]) => {
    if (!hex || typeof hex !== 'string') return fallback;
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
        const r = parseInt(clean[0] + clean[0], 16) / 255;
        const g = parseInt(clean[1] + clean[1], 16) / 255;
        const b = parseInt(clean[2] + clean[2], 16) / 255;
        return [r, g, b].some(Number.isNaN) ? fallback : [r, g, b];
    }
    if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16) / 255;
        const g = parseInt(clean.slice(2, 4), 16) / 255;
        const b = parseInt(clean.slice(4, 6), 16) / 255;
        return [r, g, b].some(Number.isNaN) ? fallback : [r, g, b];
    }
    return fallback;
};

const renderBarcodeDataUrl = (value, format = 'CODE128', showText = true, lineColor = '#000000', bgColor = '#ffffff') => {
    const canvas = document.createElement('canvas');
    const cleanVal = String(value || '').trim();
    if (!cleanVal) return null;

    const tryRender = (fmt) => {
        JsBarcode(canvas, cleanVal, {
            format: fmt,
            width: 3,
            height: 75,
            displayValue: showText,
            fontSize: 18,
            fontOptions: 'bold',
            margin: 12,
            background: bgColor || '#ffffff',
            lineColor: lineColor || '#000000'
        });
    };

    try {
        tryRender(format);
    } catch {
        try {
            tryRender('CODE128');
        } catch {
            return null;
        }
    }
    return canvas.toDataURL('image/png');
};

const BarcodePreviewSvg = ({ value, format = 'CODE128', showText = true, lineColor = '#000000', bgColor = '#ffffff' }) => {
    const svgRef = useRef(null);

    useEffect(() => {
        if (!svgRef.current || !value) return;
        const cleanVal = String(value).trim();
        const render = (fmt) => {
            JsBarcode(svgRef.current, cleanVal, {
                format: fmt,
                width: 1.6,
                height: 36,
                displayValue: showText,
                fontSize: 11,
                fontOptions: 'bold',
                margin: 4,
                background: bgColor || '#ffffff',
                lineColor: lineColor || '#000000'
            });
        };
        try {
            render(format);
        } catch {
            try {
                render('CODE128');
            } catch {}
        }
    }, [value, format, showText, lineColor, bgColor]);

    if (!value) return null;
    return <svg ref={svgRef} style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} />;
};

const BulkBarcodeSystem = ({ products = [], isLoadingProducts = false, individualTemplate = null, onToggleIndividualTemplate = null }) => {
    // Bulk Mode: 'single' | 'multiple'
    const [bulkMode, setBulkMode] = useState('multiple');

    // Single Product Bulk State
    const [singleSearch, setSingleSearch] = useState('');
    const [selectedSingleId, setSelectedSingleId] = useState('');
    const [singleQty, setSingleQty] = useState(10);

    // Multiple Products Bulk State
    const [multiSearch, setMultiSearch] = useState('');
    const [selectedMap, setSelectedMap] = useState({}); // { [productId]: true }
    const [qtyMap, setQtyMap] = useState({}); // { [productId]: number }
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 50;

    // Sticker & Layout Customization
    const [activePresetId, setActivePresetId] = useState('a4_24');
    const [layout, setLayout] = useState(() => {
        const p = SHEET_PRESETS[0];
        return {
            paperMode: p.paperMode,
            paperWidthMm: p.paperWidthMm,
            paperHeightMm: p.paperHeightMm,
            cols: p.cols,
            rows: p.rows,
            stickerWidthMm: p.stickerWidthMm,
            stickerHeightMm: p.stickerHeightMm,
            marginTopMm: p.marginTopMm,
            marginLeftMm: p.marginLeftMm,
            gapXMm: p.gapXMm,
            gapYMm: p.gapYMm
        };
    });
    const [showProductName, setShowProductName] = useState(true);
    const [showSku, setShowSku] = useState(true);
    const [showBarcodeText, setShowBarcodeText] = useState(true);
    const [barcodeFormat, setBarcodeFormat] = useState('CODE128');

    // Preview & Generation State
    const [previewPage, setPreviewPage] = useState(1);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

    // Normalize products once (never mutates existing records)
    const normalizedProducts = useMemo(() => {
        return (products || []).map(p => {
            const price = parseFloat(p.selling_price ?? p.price ?? 0) || 0;
            const mrp = parseFloat(p.mrp ?? p.original_price ?? 0) || 0;
            const discountPct = (mrp > price && price > 0) ? Math.round(((mrp - price) / mrp) * 100) : 0;
            return {
                raw: p,
                id: p.id,
                name: getProductName(p),
                sku: getProductSku(p),
                barcode: getExistingBarcode(p),
                price,
                mrp,
                discountPct,
                attrText: getProductAttributesText(p)
            };
        });
    }, [products]);

    const tplEnabled = Boolean(individualTemplate?.enabled);
    const tplCfg = individualTemplate?.customTemplateConfig || {};
    const tplFmt = individualTemplate?.format || {};
    const isCustomTpl = individualTemplate?.selectedPreset === 'custom';
    const tplBgColor = tplEnabled ? (tplFmt.background || '#ffffff') : '#ffffff';
    const tplLineColor = tplEnabled ? (tplFmt.lineColor || '#000000') : '#000000';
    const tplBorderColor = tplEnabled ? (isCustomTpl ? (tplCfg.borderColor || '#1B6B3A') : (tplFmt.borderColor || '#e2e8f0')) : '#cbd5e1';
    const tplHighlightColor = tplEnabled ? (tplCfg.highlightColor || '#166534') : '#0f172a';
    const tplCurrency = individualTemplate?.currencySymbol || '₹';
    const pdfCurrency = tplCurrency === '₹' ? 'Rs. ' : tplCurrency;
    const tplShowOfferPrice = tplEnabled && (isCustomTpl ? tplCfg.showPrice !== false : true);
    const tplShowMrp = tplEnabled && (isCustomTpl ? tplCfg.showMrp !== false : true);
    const tplShowDiscountBadge = tplEnabled && (isCustomTpl ? tplCfg.showDiscountBadge !== false : true);
    const tplShowAttributes = tplEnabled && (isCustomTpl ? tplCfg.showAttributes !== false : true);
    const tplHeaderText = tplEnabled && isCustomTpl && tplCfg.headerText ? String(tplCfg.headerText).trim() : '';
    const tplFooterNote = tplEnabled && isCustomTpl && tplCfg.showFooterNote && tplCfg.footerNote ? String(tplCfg.footerNote).trim() : '';

    const applyPreset = (presetId) => {
        setActivePresetId(presetId);
        const found = SHEET_PRESETS.find(p => p.id === presetId);
        if (!found) return;
        setLayout({
            paperMode: found.paperMode,
            paperWidthMm: found.paperWidthMm,
            paperHeightMm: found.paperHeightMm,
            cols: found.cols,
            rows: found.rows,
            stickerWidthMm: found.stickerWidthMm,
            stickerHeightMm: found.stickerHeightMm,
            marginTopMm: found.marginTopMm,
            marginLeftMm: found.marginLeftMm,
            gapXMm: found.gapXMm,
            gapYMm: found.gapYMm
        });
    };

    const updateLayoutField = (field, value) => {
        setActivePresetId('custom');
        setLayout(prev => ({
            ...prev,
            [field]: value
        }));
    };

    // Single mode filtering
    const singleFilteredProducts = useMemo(() => {
        const q = singleSearch.trim().toLowerCase();
        if (!q) return normalizedProducts.slice(0, 100);
        return normalizedProducts
            .filter(p =>
                p.name.toLowerCase().includes(q) ||
                p.sku.toLowerCase().includes(q) ||
                String(p.id).toLowerCase().includes(q) ||
                p.barcode.toLowerCase().includes(q)
            )
            .slice(0, 100);
    }, [normalizedProducts, singleSearch]);

    const selectedSingleProduct = useMemo(
        () => normalizedProducts.find(p => String(p.id) === String(selectedSingleId)) || null,
        [normalizedProducts, selectedSingleId]
    );

    // Multi mode filtering & pagination
    const multiFilteredProducts = useMemo(() => {
        const q = multiSearch.trim().toLowerCase();
        if (!q) return normalizedProducts;
        return normalizedProducts.filter(p =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            String(p.id).toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q)
        );
    }, [normalizedProducts, multiSearch]);

    useEffect(() => {
        setCurrentPage(1);
    }, [multiSearch]);

    const totalTablePages = Math.max(1, Math.ceil(multiFilteredProducts.length / ITEMS_PER_PAGE));
    const paginatedProducts = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return multiFilteredProducts.slice(start, start + ITEMS_PER_PAGE);
    }, [multiFilteredProducts, currentPage]);

    // Selection helpers
    const toggleSelectProduct = (prod) => {
        if (!prod.barcode) return;
        setSelectedMap(prev => {
            const next = { ...prev };
            if (next[prod.id]) {
                delete next[prod.id];
            } else {
                next[prod.id] = true;
            }
            return next;
        });
        setQtyMap(prev => (prev[prod.id] ? prev : { ...prev, [prod.id]: 1 }));
    };

    const handleSelectAllFiltered = () => {
        const nextSelected = { ...selectedMap };
        const nextQty = { ...qtyMap };
        multiFilteredProducts.forEach(p => {
            if (p.barcode) {
                nextSelected[p.id] = true;
                if (!nextQty[p.id] || nextQty[p.id] < 1) {
                    nextQty[p.id] = 1;
                }
            }
        });
        setSelectedMap(nextSelected);
        setQtyMap(nextQty);
    };

    const handleDeselectAll = () => {
        setSelectedMap({});
    };

    const updateProductQty = (id, rawVal) => {
        const parsed = Math.max(1, Math.min(5000, parseInt(rawVal, 10) || 1));
        setQtyMap(prev => ({ ...prev, [id]: parsed }));
    };

    // Build flattened sticker queue based on current mode
    const selectedEntries = useMemo(() => {
        if (bulkMode === 'single') {
            if (!selectedSingleProduct || !selectedSingleProduct.barcode) return [];
            const q = Math.max(1, Math.min(5000, parseInt(singleQty, 10) || 1));
            return [{ product: selectedSingleProduct, qty: q }];
        }
        return normalizedProducts
            .filter(p => selectedMap[p.id] && p.barcode)
            .map(p => ({
                product: p,
                qty: Math.max(1, Math.min(5000, parseInt(qtyMap[p.id], 10) || 1))
            }));
    }, [bulkMode, selectedSingleProduct, singleQty, normalizedProducts, selectedMap, qtyMap]);

    const selectedProductCount = selectedEntries.length;
    const totalStickerCount = useMemo(
        () => selectedEntries.reduce((sum, e) => sum + e.qty, 0),
        [selectedEntries]
    );

    const stickersPerPage = Math.max(1, (parseInt(layout.cols, 10) || 1) * (parseInt(layout.rows, 10) || 1));
    const totalPreviewPages = Math.max(1, Math.ceil(totalStickerCount / stickersPerPage));

    useEffect(() => {
        if (previewPage > totalPreviewPages) {
            setPreviewPage(totalPreviewPages);
        }
    }, [previewPage, totalPreviewPages]);

    // Slice stickers only for the currently viewed preview page (handles thousands of stickers smoothly)
    const currentPreviewStickers = useMemo(() => {
        if (totalStickerCount === 0) return [];
        const startIdx = (previewPage - 1) * stickersPerPage;
        const endIdx = startIdx + stickersPerPage;
        const result = [];
        let cursor = 0;

        for (const entry of selectedEntries) {
            const entryStart = cursor;
            const entryEnd = cursor + entry.qty;
            if (entryEnd > startIdx && entryStart < endIdx) {
                const overlapStart = Math.max(startIdx, entryStart);
                const overlapEnd = Math.min(endIdx, entryEnd);
                for (let i = overlapStart; i < overlapEnd; i++) {
                    result.push(entry.product);
                }
            }
            cursor = entryEnd;
            if (cursor >= endIdx) break;
        }
        return result;
    }, [selectedEntries, totalStickerCount, previewPage, stickersPerPage]);

    // Shared PDF Builder using pdf-lib + JsBarcode (cached per unique barcode)
    const buildPdfBytes = async (entries) => {
        const pdfDoc = await PDFDocument.create();
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

        const pageW = (layout.paperMode === 'a4' ? 210 : Math.max(20, Number(layout.paperWidthMm) || 50)) * MM_TO_PT;
        const pageH = (layout.paperMode === 'a4' ? 297 : Math.max(15, Number(layout.paperHeightMm) || 25)) * MM_TO_PT;

        const cols = Math.max(1, parseInt(layout.cols, 10) || 1);
        const rows = Math.max(1, parseInt(layout.rows, 10) || 1);
        const stickerW = Math.max(15, Number(layout.stickerWidthMm) || 50) * MM_TO_PT;
        const stickerH = Math.max(12, Number(layout.stickerHeightMm) || 25) * MM_TO_PT;
        const marginTop = Math.max(0, Number(layout.marginTopMm) || 0) * MM_TO_PT;
        const marginLeft = Math.max(0, Number(layout.marginLeftMm) || 0) * MM_TO_PT;
        const gapX = Math.max(0, Number(layout.gapXMm) || 0) * MM_TO_PT;
        const gapY = Math.max(0, Number(layout.gapYMm) || 0) * MM_TO_PT;

        // Embed each unique barcode PNG once
        const embeddedImageCache = new Map();
        for (const entry of entries) {
            const code = entry.product.barcode;
            if (!embeddedImageCache.has(code)) {
                const dataUrl = renderBarcodeDataUrl(code, barcodeFormat, showBarcodeText, tplLineColor, tplBgColor);
                if (dataUrl) {
                    const imgBytes = await fetch(dataUrl).then(r => r.arrayBuffer());
                    const pngImg = await pdfDoc.embedPng(imgBytes);
                    embeddedImageCache.set(code, pngImg);
                }
            }
        }

        const bgTuple = hexToRgbTuple(tplBgColor, [1, 1, 1]);
        const borderTuple = tplEnabled ? hexToRgbTuple(tplBorderColor, [0.85, 0.88, 0.92]) : [0.85, 0.88, 0.92];
        const lineTuple = hexToRgbTuple(tplLineColor, [0.06, 0.09, 0.16]);
        const highlightTuple = hexToRgbTuple(tplHighlightColor, [0.09, 0.4, 0.2]);
        const borderWidthPt = tplEnabled && isCustomTpl && tplCfg.borderStyle === 'none' ? 0 : (tplEnabled && isCustomTpl ? Math.max(0.5, Number(tplCfg.borderWidth || 1) * 0.5) : 0.5);

        let currentPageObj = pdfDoc.addPage([pageW, pageH]);
        let slotIndex = 0;

        for (const entry of entries) {
            const prod = entry.product;
            const pngImg = embeddedImageCache.get(prod.barcode);

            for (let c = 0; c < entry.qty; c++) {
                if (slotIndex >= cols * rows) {
                    currentPageObj = pdfDoc.addPage([pageW, pageH]);
                    slotIndex = 0;
                }

                const col = slotIndex % cols;
                const row = Math.floor(slotIndex / cols);

                const x = marginLeft + col * (stickerW + gapX);
                const yTop = pageH - marginTop - row * (stickerH + gapY);
                const yBottom = yTop - stickerH;

                currentPageObj.drawRectangle({
                    x,
                    y: yBottom,
                    width: stickerW,
                    height: stickerH,
                    borderColor: rgb(...borderTuple),
                    borderWidth: borderWidthPt,
                    color: rgb(...bgTuple)
                });

                const pad = Math.min(4, stickerW * 0.06);
                let cursorY = yTop - pad - 6;

                if (tplHeaderText) {
                    const hdrFontSize = Math.max(4.5, Math.min(6.5, stickerH * 0.08));
                    const maxChars = Math.max(10, Math.floor((stickerW - pad * 2) / (hdrFontSize * 0.55)));
                    const safeHdr = tplHeaderText.length > maxChars ? `${tplHeaderText.slice(0, maxChars - 1)}…` : tplHeaderText;
                    const hdrW = fontBold.widthOfTextAtSize(safeHdr, hdrFontSize);
                    currentPageObj.drawText(safeHdr, {
                        x: x + Math.max(pad, (stickerW - hdrW) / 2),
                        y: cursorY,
                        size: hdrFontSize,
                        font: fontBold,
                        color: rgb(...highlightTuple)
                    });
                    cursorY -= hdrFontSize + 1.5;
                }

                if (showProductName) {
                    const nameFontSize = Math.max(5.5, Math.min(8, stickerH * 0.1));
                    const maxChars = Math.max(10, Math.floor((stickerW - pad * 2) / (nameFontSize * 0.52)));
                    const titleText = prod.name.length > maxChars ? `${prod.name.slice(0, maxChars - 1)}…` : prod.name;
                    const textW = fontBold.widthOfTextAtSize(titleText, nameFontSize);
                    currentPageObj.drawText(titleText, {
                        x: x + Math.max(pad, (stickerW - textW) / 2),
                        y: cursorY,
                        size: nameFontSize,
                        font: fontBold,
                        color: rgb(...lineTuple)
                    });
                    cursorY -= nameFontSize + 1.5;
                }

                if (tplShowAttributes && prod.attrText) {
                    const attrFontSize = Math.max(4.5, Math.min(6.2, stickerH * 0.075));
                    const maxChars = Math.max(10, Math.floor((stickerW - pad * 2) / (attrFontSize * 0.52)));
                    const safeAttr = prod.attrText.length > maxChars ? `${prod.attrText.slice(0, maxChars - 1)}…` : prod.attrText;
                    const attrW = fontRegular.widthOfTextAtSize(safeAttr, attrFontSize);
                    currentPageObj.drawText(safeAttr, {
                        x: x + Math.max(pad, (stickerW - attrW) / 2),
                        y: cursorY,
                        size: attrFontSize,
                        font: fontRegular,
                        color: rgb(0.35, 0.42, 0.51)
                    });
                    cursorY -= attrFontSize + 1.5;
                }

                if (showSku && prod.sku) {
                    const skuFontSize = Math.max(4.8, Math.min(6.5, stickerH * 0.08));
                    const skuText = `SKU: ${prod.sku}`;
                    const maxChars = Math.max(10, Math.floor((stickerW - pad * 2) / (skuFontSize * 0.52)));
                    const safeSku = skuText.length > maxChars ? `${skuText.slice(0, maxChars - 1)}…` : skuText;
                    const skuW = fontRegular.widthOfTextAtSize(safeSku, skuFontSize);
                    currentPageObj.drawText(safeSku, {
                        x: x + Math.max(pad, (stickerW - skuW) / 2),
                        y: cursorY,
                        size: skuFontSize,
                        font: fontRegular,
                        color: rgb(0.35, 0.42, 0.51)
                    });
                    cursorY -= skuFontSize + 1.5;
                }

                if (tplEnabled && (tplShowOfferPrice || tplShowMrp) && (prod.price > 0 || prod.mrp > 0)) {
                    const priceParts = [];
                    if (tplShowOfferPrice && prod.price > 0) priceParts.push(`Price: ${pdfCurrency}${prod.price}`);
                    if (tplShowMrp && prod.mrp > prod.price) priceParts.push(`MRP: ${pdfCurrency}${prod.mrp}`);
                    if (tplShowDiscountBadge && prod.discountPct > 0) priceParts.push(`(${prod.discountPct}% OFF)`);
                    const priceLine = priceParts.join('  ');
                    if (priceLine) {
                        const priceFontSize = Math.max(5, Math.min(7.5, stickerH * 0.09));
                        const priceW = fontBold.widthOfTextAtSize(priceLine, priceFontSize);
                        currentPageObj.drawText(priceLine, {
                            x: x + Math.max(pad, (stickerW - priceW) / 2),
                            y: cursorY,
                            size: priceFontSize,
                            font: fontBold,
                            color: rgb(...highlightTuple)
                        });
                        cursorY -= priceFontSize + 2;
                    }
                }

                const footerReserve = tplFooterNote ? 8 : 0;
                if (pngImg) {
                    const availW = Math.max(10, stickerW - pad * 2);
                    const availH = Math.max(10, cursorY - (yBottom + footerReserve) + 2);
                    const dims = pngImg.scaleToFit(availW, availH);
                    currentPageObj.drawImage(pngImg, {
                        x: x + (stickerW - dims.width) / 2,
                        y: yBottom + footerReserve + Math.max(2, (availH - dims.height) / 2),
                        width: dims.width,
                        height: dims.height
                    });
                }

                if (tplFooterNote) {
                    const ftrFontSize = 4.5;
                    const maxChars = Math.max(12, Math.floor((stickerW - pad * 2) / (ftrFontSize * 0.5)));
                    const safeFtr = tplFooterNote.length > maxChars ? `${tplFooterNote.slice(0, maxChars - 1)}…` : tplFooterNote;
                    const ftrW = fontRegular.widthOfTextAtSize(safeFtr, ftrFontSize);
                    currentPageObj.drawText(safeFtr, {
                        x: x + Math.max(pad, (stickerW - ftrW) / 2),
                        y: yBottom + 3,
                        size: ftrFontSize,
                        font: fontRegular,
                        color: rgb(0.45, 0.5, 0.58)
                    });
                }

                slotIndex++;
            }
        }

        return pdfDoc.save();
    };

    const handleDownloadPdf = async (entriesOverride = null, filenameOverride = null) => {
        const targetEntries = entriesOverride || selectedEntries;
        if (!targetEntries || targetEntries.length === 0) {
            alert('Please select at least one product with a valid barcode.');
            return;
        }
        try {
            setIsGeneratingPdf(true);
            const pdfBytes = await buildPdfBytes(targetEntries);
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filenameOverride || (
                targetEntries.length === 1
                    ? `barcode-${targetEntries[0].product.barcode}-x${targetEntries[0].qty}.pdf`
                    : `bulk-barcodes-${targetEntries.length}-products.pdf`
            );
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
        } catch (err) {
            console.error('[Bulk Barcode PDF Error]', err);
            alert('Failed to generate PDF: ' + (err?.message || 'Unknown error'));
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    const handlePrintAll = async (entriesOverride = null) => {
        const targetEntries = entriesOverride || selectedEntries;
        if (!targetEntries || targetEntries.length === 0) {
            alert('Please select at least one product with a valid barcode.');
            return;
        }
        const printWin = window.open('', '_blank');
        if (!printWin) {
            alert('Please allow popups to print barcode labels.');
            return;
        }

        // Pre-render each unique barcode once as 300-DPI PNG
        const imgCache = new Map();
        for (const entry of targetEntries) {
            const code = entry.product.barcode;
            if (!imgCache.has(code)) {
                imgCache.set(code, renderBarcodeDataUrl(code, barcodeFormat, showBarcodeText, tplLineColor, tplBgColor));
            }
        }

        const pageW = layout.paperMode === 'a4' ? 210 : Math.max(20, Number(layout.paperWidthMm) || 50);
        const pageH = layout.paperMode === 'a4' ? 297 : Math.max(15, Number(layout.paperHeightMm) || 25);
        const cols = Math.max(1, parseInt(layout.cols, 10) || 1);
        const rows = Math.max(1, parseInt(layout.rows, 10) || 1);
        const perPage = cols * rows;

        const esc = (s) => String(s || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const stickerHtmlList = [];
        for (const entry of targetEntries) {
            const prod = entry.product;
            const imgSrc = imgCache.get(prod.barcode) || '';
            const safeName = esc(prod.name);
            const safeSku = esc(prod.sku);
            const safeAttr = esc(prod.attrText);
            const safeHdr = esc(tplHeaderText);
            const safeFtr = esc(tplFooterNote);

            const priceHtml = (tplEnabled && (tplShowOfferPrice || tplShowMrp) && (prod.price > 0 || prod.mrp > 0))
                ? `<div class="s-price-row">
                    ${tplShowOfferPrice && prod.price > 0 ? `<span class="s-price">${esc(tplCurrency)}${prod.price}</span>` : ''}
                    ${tplShowMrp && prod.mrp > prod.price ? `<span class="s-mrp">${esc(tplCurrency)}${prod.mrp}</span>` : ''}
                    ${tplShowDiscountBadge && prod.discountPct > 0 ? `<span class="s-disc">${prod.discountPct}% OFF</span>` : ''}
                   </div>`
                : '';

            const cardHtml = `
                <div class="sticker">
                    ${safeHdr ? `<div class="s-hdr">${safeHdr}</div>` : ''}
                    ${showProductName ? `<div class="s-name">${safeName}</div>` : ''}
                    ${tplShowAttributes && safeAttr ? `<div class="s-attr">${safeAttr}</div>` : ''}
                    ${showSku && safeSku ? `<div class="s-sku">SKU: ${safeSku}</div>` : ''}
                    ${priceHtml}
                    ${imgSrc ? `<img class="s-img" src="${imgSrc}" alt="${prod.barcode}" />` : ''}
                    ${safeFtr ? `<div class="s-ftr">${safeFtr}</div>` : ''}
                </div>
            `;
            for (let c = 0; c < entry.qty; c++) {
                stickerHtmlList.push(cardHtml);
            }
        }

        const pagesHtml = [];
        for (let i = 0; i < stickerHtmlList.length; i += perPage) {
            pagesHtml.push(`<div class="sheet">${stickerHtmlList.slice(i, i + perPage).join('')}</div>`);
        }

        printWin.document.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <title>Bulk Barcode Labels</title>
                    <style>
                        @page {
                            size: ${pageW}mm ${pageH}mm;
                            margin: 0;
                        }
                        * {
                            box-sizing: border-box;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        body {
                            margin: 0;
                            padding: 0;
                            font-family: Arial, Helvetica, sans-serif;
                            background: #ffffff;
                        }
                        .sheet {
                            width: ${pageW}mm;
                            height: ${pageH}mm;
                            padding-top: ${Number(layout.marginTopMm) || 0}mm;
                            padding-left: ${Number(layout.marginLeftMm) || 0}mm;
                            display: grid;
                            grid-template-columns: repeat(${cols}, ${Number(layout.stickerWidthMm) || 50}mm);
                            grid-auto-rows: ${Number(layout.stickerHeightMm) || 25}mm;
                            column-gap: ${Number(layout.gapXMm) || 0}mm;
                            row-gap: ${Number(layout.gapYMm) || 0}mm;
                            page-break-after: always;
                            overflow: hidden;
                        }
                        .sheet:last-child {
                            page-break-after: auto;
                        }
                        .sticker {
                            width: ${Number(layout.stickerWidthMm) || 50}mm;
                            height: ${Number(layout.stickerHeightMm) || 25}mm;
                            padding: 1.5mm;
                            border: ${tplEnabled && isCustomTpl ? `${tplCfg.borderStyle === 'none' ? '0' : `${Math.max(0.3, (tplCfg.borderWidth || 1) * 0.25)}mm ${tplCfg.borderStyle || 'solid'} ${tplBorderColor}`}` : '0.2mm dashed #e2e8f0'};
                            border-radius: ${tplEnabled && isCustomTpl ? `${Math.min(4, (tplCfg.borderRadius || 0) * 0.25)}mm` : '0'};
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            overflow: hidden;
                            text-align: center;
                            background: ${tplBgColor};
                            color: ${tplLineColor};
                        }
                        .s-hdr {
                            font-size: 5.5pt;
                            font-weight: 800;
                            color: ${tplHighlightColor};
                            text-transform: uppercase;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            max-width: 100%;
                            margin-bottom: 0.3mm;
                        }
                        .s-name {
                            font-size: 7.5pt;
                            font-weight: 700;
                            color: ${tplLineColor};
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            max-width: 100%;
                            margin-bottom: 0.4mm;
                        }
                        .s-attr {
                            font-size: 5.5pt;
                            color: #475569;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            max-width: 100%;
                            margin-bottom: 0.3mm;
                        }
                        .s-sku {
                            font-size: 6pt;
                            color: #475569;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            max-width: 100%;
                            margin-bottom: 0.4mm;
                        }
                        .s-price-row {
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            gap: 1.5mm;
                            margin-bottom: 0.4mm;
                            flex-wrap: wrap;
                        }
                        .s-price {
                            font-size: 7.5pt;
                            font-weight: 800;
                            color: ${tplHighlightColor};
                        }
                        .s-mrp {
                            font-size: 6pt;
                            color: #64748b;
                            text-decoration: line-through;
                        }
                        .s-disc {
                            font-size: 5pt;
                            font-weight: 800;
                            background: #dcfce7;
                            color: #166534;
                            padding: 0.2mm 0.8mm;
                            border-radius: 0.8mm;
                        }
                        .s-ftr {
                            font-size: 4.8pt;
                            color: #64748b;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            max-width: 100%;
                            margin-top: 0.3mm;
                        }
                        .s-img {
                            max-width: 100%;
                            max-height: ${tplEnabled ? '52%' : '70%'};
                            object-fit: contain;
                            image-rendering: pixelated;
                        }
                        @media print {
                            .sticker { border: none; }
                        }
                    </style>
                </head>
                <body>
                    ${pagesHtml.join('')}
                    <script>
                        window.onload = function () {
                            setTimeout(function () { window.print(); }, 300);
                        };
                    </script>
                </body>
            </html>
        `);
        printWin.document.close();
    };

    const selectedFilteredCount = useMemo(
        () => multiFilteredProducts.filter(p => selectedMap[p.id]).length,
        [multiFilteredProducts, selectedMap]
    );

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Workflow Step Strip */}
            <div style={{
                background: 'white',
                borderRadius: '16px',
                border: '1px solid #E2E8F0',
                padding: '0.85rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.8rem', fontWeight: '750', color: '#334155' }}>
                    <span style={{ color: '#059669' }}>1. Select Product(s)</span>
                    <span>→</span>
                    <span style={{ color: '#059669' }}>2. Enter Quantities</span>
                    <span>→</span>
                    <span style={{ color: '#059669' }}>3. Customize Sticker Layout</span>
                    <span>→</span>
                    <span style={{ color: '#059669' }}>4. Preview</span>
                    <span>→</span>
                    <span style={{ color: '#064E3B', fontWeight: '850' }}>5. Download PDF / Print All</span>
                </div>

                {/* Single vs Multiple Mode Toggle */}
                <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '4px', borderRadius: '12px', gap: '4px' }}>
                    <button
                        type="button"
                        onClick={() => setBulkMode('single')}
                        style={{
                            padding: '0.45rem 0.9rem',
                            borderRadius: '9px',
                            border: 'none',
                            background: bulkMode === 'single' ? '#FFFFFF' : 'transparent',
                            color: bulkMode === 'single' ? '#064E3B' : '#475569',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            boxShadow: bulkMode === 'single' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none'
                        }}
                    >
                        Single Product – Bulk
                    </button>
                    <button
                        type="button"
                        onClick={() => setBulkMode('multiple')}
                        style={{
                            padding: '0.45rem 0.9rem',
                            borderRadius: '9px',
                            border: 'none',
                            background: bulkMode === 'multiple' ? '#FFFFFF' : 'transparent',
                            color: bulkMode === 'multiple' ? '#064E3B' : '#475569',
                            fontWeight: '800',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            boxShadow: bulkMode === 'multiple' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none'
                        }}
                    >
                        Multiple Products – Bulk
                    </button>
                </div>
            </div>

            {tplEnabled && (
                <div style={{
                    background: '#ECFDF5',
                    border: '1.5px solid #10B981',
                    borderRadius: '14px',
                    padding: '0.75rem 1.15rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', fontWeight: '750', color: '#065F46' }}>
                        <CheckCircle2 size={16} color="#059669" />
                        <span>
                            Using Individual Barcode Template ({individualTemplate?.selectedPreset || 'standard'}) — Price, Offer Price, MRP &amp; template styling are applied to all bulk stickers.
                        </span>
                    </div>
                    {typeof onToggleIndividualTemplate === 'function' && (
                        <button
                            type="button"
                            onClick={() => onToggleIndividualTemplate(false)}
                            style={{
                                padding: '0.3rem 0.7rem',
                                borderRadius: '8px',
                                border: '1px solid #A7F3D0',
                                background: '#FFFFFF',
                                color: '#047857',
                                fontSize: '0.75rem',
                                fontWeight: '750',
                                cursor: 'pointer'
                            }}
                        >
                            Disable Template
                        </button>
                    )}
                </div>
            )}

            {/* Main 2-Column Workspace */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
                {/* Left Column: Product Selection & Quantities */}
                <div style={{ background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {bulkMode === 'single' ? (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Package size={18} color="#059669" />
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>
                                    Single Product – Bulk Barcode Printing
                                </h3>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#475569', marginBottom: '4px' }}>
                                    Search &amp; Select Product
                                </label>
                                <div style={{ position: 'relative', marginBottom: '0.6rem' }}>
                                    <Search size={15} color="#64748B" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                                    <input
                                        type="text"
                                        value={singleSearch}
                                        onChange={(e) => setSingleSearch(e.target.value)}
                                        placeholder="Search by product name, SKU, ID, or barcode..."
                                        style={{ width: '100%', padding: '0.6rem 0.75rem 0.6rem 2.2rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem', boxSizing: 'border-box', outline: 'none' }}
                                    />
                                </div>
                                <select
                                    value={selectedSingleId}
                                    onChange={(e) => setSelectedSingleId(e.target.value)}
                                    style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: '#FFFFFF', outline: 'none' }}
                                >
                                    <option value="">-- Select a product ({singleFilteredProducts.length} shown) --</option>
                                    {singleFilteredProducts.map(p => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} | SKU: {p.sku} | Barcode: {p.barcode || 'Not Assigned'}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedSingleProduct && (
                                <div style={{ padding: '1rem', borderRadius: '14px', background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <div style={{ fontSize: '0.95rem', fontWeight: '850', color: '#0F172A' }}>{selectedSingleProduct.name}</div>
                                            <div style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: '600' }}>
                                                ID: {selectedSingleProduct.id} • SKU: {selectedSingleProduct.sku}
                                            </div>
                                        </div>
                                        {selectedSingleProduct.barcode ? (
                                            <span style={{ fontSize: '0.76rem', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', background: '#DCFCE7', color: '#166534' }}>
                                                Barcode: {selectedSingleProduct.barcode}
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: '0.76rem', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', background: '#FEE2E2', color: '#B91C1C' }}>
                                                No Existing Barcode
                                            </span>
                                        )}
                                    </div>

                                    {selectedSingleProduct.barcode ? (
                                        <div style={{ background: '#FFFFFF', padding: '0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                            <BarcodePreviewSvg value={selectedSingleProduct.barcode} format={barcodeFormat} showText={showBarcodeText} />
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#B91C1C', fontSize: '0.78rem', fontWeight: '600' }}>
                                            <AlertCircle size={15} />
                                            <span>This product does not have an existing barcode. Assign one in Inventory first.</span>
                                        </div>
                                    )}

                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: '750', color: '#334155', marginBottom: '6px' }}>
                                            Number of Stickers
                                        </label>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            {[10, 50, 100].map(preset => (
                                                <button
                                                    key={preset}
                                                    type="button"
                                                    onClick={() => setSingleQty(preset)}
                                                    style={{
                                                        padding: '0.45rem 0.85rem',
                                                        borderRadius: '8px',
                                                        border: Number(singleQty) === preset ? '1.5px solid #059669' : '1px solid #CBD5E1',
                                                        background: Number(singleQty) === preset ? '#ECFDF5' : '#FFFFFF',
                                                        color: '#064E3B',
                                                        fontWeight: '800',
                                                        fontSize: '0.8rem',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    {preset}
                                                </button>
                                            ))}
                                            <input
                                                type="number"
                                                min={1}
                                                max={5000}
                                                value={singleQty}
                                                onChange={(e) => setSingleQty(Math.max(1, Math.min(5000, parseInt(e.target.value, 10) || 1)))}
                                                style={{ width: '95px', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', fontWeight: '750' }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Layers size={18} color="#059669" />
                                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>
                                        Multiple Products – Bulk Selection
                                    </h3>
                                </div>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button
                                        type="button"
                                        onClick={handleSelectAllFiltered}
                                        style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#065F46', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    >
                                        <CheckSquare size={13} /> Select All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleDeselectAll}
                                        style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontSize: '0.75rem', fontWeight: '750', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    >
                                        <Square size={13} /> Deselect All
                                    </button>
                                </div>
                            </div>

                            {/* Search Bar */}
                            <div style={{ position: 'relative' }}>
                                <Search size={15} color="#64748B" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                                <input
                                    type="text"
                                    value={multiSearch}
                                    onChange={(e) => setMultiSearch(e.target.value)}
                                    placeholder="Search by product name, SKU, product ID, or barcode..."
                                    style={{ width: '100%', padding: '0.6rem 0.75rem 0.6rem 2.2rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem', boxSizing: 'border-box', outline: 'none' }}
                                />
                            </div>

                            {/* Counts Summary Bar */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '0.6rem 0.9rem', borderRadius: '10px', background: '#F0FDF4', border: '1px solid #BBF7D0', fontSize: '0.78rem', fontWeight: '750', color: '#065F46' }}>
                                <span>Selected Products: <strong>{selectedProductCount}</strong> (Filtered: {selectedFilteredCount}/{multiFilteredProducts.length})</span>
                                <span>Total Stickers: <strong>{totalStickerCount}</strong></span>
                            </div>

                            {/* Paginated Products Table */}
                            <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                                <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
                                        <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', position: 'sticky', top: 0, zIndex: 2 }}>
                                            <tr>
                                                <th style={{ padding: '0.6rem 0.75rem', width: '36px' }}></th>
                                                <th style={{ padding: '0.6rem 0.5rem', color: '#475569', fontWeight: '800' }}>Product &amp; SKU</th>
                                                <th style={{ padding: '0.6rem 0.5rem', color: '#475569', fontWeight: '800' }}>Barcode</th>
                                                <th style={{ padding: '0.6rem 0.5rem', color: '#475569', fontWeight: '800', width: '80px' }}>Qty</th>
                                                <th style={{ padding: '0.6rem 0.5rem', color: '#475569', fontWeight: '800', textAlign: 'right' }}>Single</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {isLoadingProducts ? (
                                                <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>Loading products...</td></tr>
                                            ) : paginatedProducts.length === 0 ? (
                                                <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>No matching products found.</td></tr>
                                            ) : paginatedProducts.map(prod => {
                                                const isChecked = Boolean(selectedMap[prod.id]);
                                                const hasBarcode = Boolean(prod.barcode);
                                                const q = qtyMap[prod.id] || 1;
                                                return (
                                                    <tr key={prod.id} style={{ borderBottom: '1px solid #F1F5F9', background: isChecked ? '#F0FDF4' : '#FFFFFF' }}>
                                                        <td style={{ padding: '0.55rem 0.75rem' }}>
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                disabled={!hasBarcode}
                                                                onChange={() => toggleSelectProduct(prod)}
                                                                style={{ width: '15px', height: '15px', accentColor: '#059669', cursor: hasBarcode ? 'pointer' : 'not-allowed' }}
                                                            />
                                                        </td>
                                                        <td style={{ padding: '0.55rem 0.5rem' }}>
                                                            <div style={{ fontWeight: '750', color: '#0F172A' }}>{prod.name}</div>
                                                            <div style={{ fontSize: '0.7rem', color: '#64748B' }}>ID: {prod.id} • SKU: {prod.sku}</div>
                                                        </td>
                                                        <td style={{ padding: '0.55rem 0.5rem' }}>
                                                            {hasBarcode ? (
                                                                <span style={{ fontFamily: 'monospace', fontWeight: '700', color: '#0F172A', background: '#F1F5F9', padding: '2px 6px', borderRadius: '6px' }}>
                                                                    {prod.barcode}
                                                                </span>
                                                            ) : (
                                                                <span style={{ color: '#DC2626', fontSize: '0.72rem', fontWeight: '700' }}>No Barcode</span>
                                                            )}
                                                        </td>
                                                        <td style={{ padding: '0.55rem 0.5rem' }}>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={5000}
                                                                disabled={!hasBarcode}
                                                                value={q}
                                                                onChange={(e) => updateProductQty(prod.id, e.target.value)}
                                                                style={{ width: '64px', padding: '0.3rem 0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', fontWeight: '750' }}
                                                            />
                                                        </td>
                                                        <td style={{ padding: '0.55rem 0.5rem', textAlign: 'right' }}>
                                                            <div style={{ display: 'inline-flex', gap: '4px' }}>
                                                                <button
                                                                    type="button"
                                                                    disabled={!hasBarcode || isGeneratingPdf}
                                                                    onClick={() => handleDownloadPdf([{ product: prod, qty: q }], `barcode-${prod.barcode}.pdf`)}
                                                                    title="Download individual product barcode PDF"
                                                                    style={{ padding: '4px 7px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', cursor: hasBarcode ? 'pointer' : 'not-allowed', opacity: hasBarcode ? 1 : 0.4 }}
                                                                >
                                                                    <Download size={13} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={!hasBarcode}
                                                                    onClick={() => handlePrintAll([{ product: prod, qty: 1 }])}
                                                                    title="Print single barcode"
                                                                    style={{ padding: '4px 7px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', cursor: hasBarcode ? 'pointer' : 'not-allowed', opacity: hasBarcode ? 1 : 0.4 }}
                                                                >
                                                                    <Printer size={13} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Table Pagination */}
                                {totalTablePages > 1 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.85rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', fontSize: '0.76rem' }}>
                                        <span style={{ color: '#64748B', fontWeight: '600' }}>Page {currentPage} of {totalTablePages}</span>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button
                                                type="button"
                                                disabled={currentPage <= 1}
                                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                                style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: currentPage <= 1 ? 'not-allowed' : 'pointer' }}
                                            >
                                                Prev
                                            </button>
                                            <button
                                                type="button"
                                                disabled={currentPage >= totalTablePages}
                                                onClick={() => setCurrentPage(p => Math.min(totalTablePages, p + 1))}
                                                style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: currentPage >= totalTablePages ? 'not-allowed' : 'pointer' }}
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Right Column: Sticker Customization & Preview + Export */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Sticker Layout Customization */}
                    <div style={{ background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Settings2 size={18} color="#059669" />
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>
                                Sticker &amp; Sheet Customization
                            </h3>
                        </div>

                        {/* Preset Selector */}
                        <div>
                            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '750', color: '#475569', marginBottom: '4px' }}>
                                Printer &amp; Paper Preset
                            </label>
                            <select
                                value={activePresetId}
                                onChange={(e) => applyPreset(e.target.value)}
                                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.83rem', fontWeight: '650', background: '#FFFFFF' }}
                            >
                                {SHEET_PRESETS.map(p => (
                                    <option key={p.id} value={p.id}>{p.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* Content Toggles */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.8rem', fontWeight: '700', color: '#334155' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                                <input type="checkbox" checked={showProductName} onChange={(e) => setShowProductName(e.target.checked)} style={{ accentColor: '#059669' }} />
                                Product Name
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                                <input type="checkbox" checked={showSku} onChange={(e) => setShowSku(e.target.checked)} style={{ accentColor: '#059669' }} />
                                SKU / Code
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                                <input type="checkbox" checked={showBarcodeText} onChange={(e) => setShowBarcodeText(e.target.checked)} style={{ accentColor: '#059669' }} />
                                Barcode Number
                            </label>
                            <select
                                value={barcodeFormat}
                                onChange={(e) => setBarcodeFormat(e.target.value)}
                                style={{ marginLeft: 'auto', padding: '3px 8px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.76rem', fontWeight: '750' }}
                            >
                                <option value="CODE128">CODE128 (Recommended)</option>
                                <option value="EAN13">EAN-13</option>
                                <option value="CODE39">CODE39</option>
                            </select>
                        </div>

                        {/* Dimensions & Grid Inputs */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.6rem', fontSize: '0.74rem' }}>
                            {layout.paperMode === 'custom' && (
                                <>
                                    <div>
                                        <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Paper W (mm)</label>
                                        <input type="number" min={20} max={400} step="0.5" value={layout.paperWidthMm} onChange={(e) => updateLayoutField('paperWidthMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Paper H (mm)</label>
                                        <input type="number" min={15} max={400} step="0.5" value={layout.paperHeightMm} onChange={(e) => updateLayoutField('paperHeightMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                                    </div>
                                </>
                            )}
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Sticker W (mm)</label>
                                <input type="number" min={15} max={200} step="0.5" value={layout.stickerWidthMm} onChange={(e) => updateLayoutField('stickerWidthMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Sticker H (mm)</label>
                                <input type="number" min={12} max={200} step="0.5" value={layout.stickerHeightMm} onChange={(e) => updateLayoutField('stickerHeightMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Columns</label>
                                <input type="number" min={1} max={12} value={layout.cols} onChange={(e) => updateLayoutField('cols', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Rows / Page</label>
                                <input type="number" min={1} max={20} value={layout.rows} onChange={(e) => updateLayoutField('rows', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Top Margin</label>
                                <input type="number" min={0} max={50} step="0.5" value={layout.marginTopMm} onChange={(e) => updateLayoutField('marginTopMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Left Margin</label>
                                <input type="number" min={0} max={50} step="0.5" value={layout.marginLeftMm} onChange={(e) => updateLayoutField('marginLeftMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Col Gap (mm)</label>
                                <input type="number" min={0} max={30} step="0.5" value={layout.gapXMm} onChange={(e) => updateLayoutField('gapXMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', color: '#64748B', fontWeight: '700', marginBottom: '2px' }}>Row Gap (mm)</label>
                                <input type="number" min={0} max={30} step="0.5" value={layout.gapYMm} onChange={(e) => updateLayoutField('gapYMm', e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
                            </div>
                        </div>
                    </div>

                    {/* Live Sheet Preview & Action Buttons */}
                    <div style={{ background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Eye size={18} color="#059669" />
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '850', color: '#0F172A' }}>
                                    Print Preview ({totalStickerCount} Sticker{totalStickerCount === 1 ? '' : 's'})
                                </h3>
                            </div>
                            {totalStickerCount > 0 && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: '700', color: '#475569' }}>
                                    <button type="button" disabled={previewPage <= 1} onClick={() => setPreviewPage(p => Math.max(1, p - 1))} style={{ padding: '3px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: previewPage <= 1 ? 'not-allowed' : 'pointer' }}>
                                        <ChevronLeft size={14} />
                                    </button>
                                    <span>Page {previewPage} / {totalPreviewPages}</span>
                                    <button type="button" disabled={previewPage >= totalPreviewPages} onClick={() => setPreviewPage(p => Math.min(totalPreviewPages, p + 1))} style={{ padding: '3px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: previewPage >= totalPreviewPages ? 'not-allowed' : 'pointer' }}>
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {totalStickerCount === 0 ? (
                            <div style={{ padding: '2rem 1rem', textAlign: 'center', borderRadius: '14px', background: '#F8FAFC', border: '1px dashed #CBD5E1', color: '#64748B', fontSize: '0.84rem' }}>
                                Select product(s) and enter sticker quantities to preview the layout.
                            </div>
                        ) : (
                            <div style={{
                                padding: '1rem',
                                borderRadius: '14px',
                                background: '#F1F5F9',
                                border: '1px solid #E2E8F0',
                                maxHeight: '340px',
                                overflow: 'auto'
                            }}>
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: `repeat(${Math.max(1, Math.min(6, parseInt(layout.cols, 10) || 1))}, minmax(110px, 1fr))`,
                                    gap: '8px'
                                }}>
                                    {currentPreviewStickers.map((prod, idx) => (
                                        <div key={`${prod.id}-${idx}`} style={{
                                            background: tplBgColor,
                                            border: tplEnabled && isCustomTpl
                                                ? (tplCfg.borderStyle === 'none' ? '1px solid transparent' : `${Math.min(3, tplCfg.borderWidth || 1)}px ${tplCfg.borderStyle || 'solid'} ${tplBorderColor}`)
                                                : `1px solid ${tplBorderColor}`,
                                            borderRadius: tplEnabled && isCustomTpl ? `${Math.min(12, Math.round((tplCfg.borderRadius || 8) / 2))}px` : '8px',
                                            padding: '6px',
                                            textAlign: 'center',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            overflow: 'hidden',
                                            gap: '2px'
                                        }}>
                                            {tplHeaderText && (
                                                <div style={{ fontSize: '0.58rem', fontWeight: '800', color: tplHighlightColor, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                                    {tplHeaderText}
                                                </div>
                                            )}
                                            {showProductName && (
                                                <div style={{ fontSize: '0.7rem', fontWeight: '800', color: tplLineColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                                    {prod.name}
                                                </div>
                                            )}
                                            {tplShowAttributes && prod.attrText && (
                                                <div style={{ fontSize: '0.58rem', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                                    {prod.attrText}
                                                </div>
                                            )}
                                            {showSku && prod.sku && (
                                                <div style={{ fontSize: '0.62rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                                    SKU: {prod.sku}
                                                </div>
                                            )}
                                            {tplEnabled && (tplShowOfferPrice || tplShowMrp) && (prod.price > 0 || prod.mrp > 0) && (
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                                    {tplShowOfferPrice && prod.price > 0 && (
                                                        <span style={{ fontSize: '0.72rem', fontWeight: '850', color: tplHighlightColor }}>
                                                            {tplCurrency}{prod.price}
                                                        </span>
                                                    )}
                                                    {tplShowMrp && prod.mrp > prod.price && (
                                                        <span style={{ fontSize: '0.6rem', color: '#64748B', textDecoration: 'line-through' }}>
                                                            {tplCurrency}{prod.mrp}
                                                        </span>
                                                    )}
                                                    {tplShowDiscountBadge && prod.discountPct > 0 && (
                                                        <span style={{ fontSize: '0.54rem', fontWeight: '800', background: '#DCFCE7', color: '#166534', padding: '1px 4px', borderRadius: '4px' }}>
                                                            {prod.discountPct}% OFF
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            <BarcodePreviewSvg value={prod.barcode} format={barcodeFormat} showText={showBarcodeText} lineColor={tplLineColor} bgColor={tplBgColor} />
                                            {tplFooterNote && (
                                                <div style={{ fontSize: '0.54rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                                    {tplFooterNote}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Final Actions */}
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                disabled={totalStickerCount === 0 || isGeneratingPdf}
                                onClick={() => handleDownloadPdf()}
                                style={{
                                    flex: 1,
                                    padding: '0.75rem 1rem',
                                    borderRadius: '12px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                    color: '#FFFFFF',
                                    fontWeight: '850',
                                    fontSize: '0.86rem',
                                    cursor: totalStickerCount === 0 || isGeneratingPdf ? 'not-allowed' : 'pointer',
                                    opacity: totalStickerCount === 0 || isGeneratingPdf ? 0.6 : 1,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px'
                                }}
                            >
                                <Download size={16} />
                                <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download Combined PDF'}</span>
                            </button>
                            <button
                                type="button"
                                disabled={totalStickerCount === 0}
                                onClick={() => handlePrintAll()}
                                style={{
                                    flex: 1,
                                    padding: '0.75rem 1rem',
                                    borderRadius: '12px',
                                    border: '1px solid #064E3B',
                                    background: '#ECFDF5',
                                    color: '#064E3B',
                                    fontWeight: '850',
                                    fontSize: '0.86rem',
                                    cursor: totalStickerCount === 0 ? 'not-allowed' : 'pointer',
                                    opacity: totalStickerCount === 0 ? 0.6 : 1,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px'
                                }}
                            >
                                <Printer size={16} />
                                <span>Print All ({totalStickerCount})</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BulkBarcodeSystem;

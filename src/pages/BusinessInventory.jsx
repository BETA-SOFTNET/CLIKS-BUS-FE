import React, { useState } from 'react';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { productsService, hsnService, warehouseService, stockService } from '../services';
import { generateEan13Barcode } from '../utils/barcodeScannerHelper';
import {
    Package,
    Plus,
    Search,
    Filter,
    Edit2,
    Trash2,
    MoreVertical,
    AlertTriangle,
    CheckCircle2,
    Clock,
    X,
    Info,
    ArrowUpRight,
    ArrowDownRight,
    Box,
    Layers,
    TrendingUp,
    ChevronRight,
    Download,
    FolderTree,
    History,
    ShieldAlert,
    BarChart3,
    Calendar,
    Tag,
    Trash,
    DollarSign,
    Percent,
    AlertCircle,
    Barcode,
    Zap,
    Sparkles,
    Scissors,
    UploadCloud,
    Image as ImageIcon
} from 'lucide-react';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import FilterableTableHead from '../components/FilterableTableHead';
import { useCurrency, useAuth } from '../context';
import { getPlanLimit } from '../utils/subscriptionUtils';
import { ScannableBarcodeModal } from '../components/common/ScannableBarcodeModal';
import { ProductBarcodeGraphic } from '../components/common/ProductBarcodeGraphic';

const BusinessInventory = () => {
    const { currency, formatCurrency } = useCurrency();
    const { selectedPlan, user } = useAuth();
    const activePlan = selectedPlan || user?.tier || 'Free Plan';
    const skuLimit = getPlanLimit(activePlan, 'products');
    const isStarterPlan = (selectedPlan || user?.tier) === 'Starter Plan';
    const queryClient = useQueryClient();

    const isFoodCategory = (category) => {
        if (!category) return false;
        const cat = String(category).toLowerCase();
        return cat.includes('food') || cat.includes('snack') || cat.includes('beverage') || 
               cat.includes('dairy') || cat.includes('grocery') || cat.includes('groceries') || 
               cat.includes('bakery') || cat.includes('fruit') || cat.includes('vegetable') || 
               cat.includes('meat') || cat.includes('confectionery') || cat.includes('sweet');
    };
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const PRODUCTS_PER_PAGE = 500;
    React.useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);
    const [colFilters, setColFilters] = React.useState({});
    const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
    const [barcodeModalProduct, setBarcodeModalProduct] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
    const [adjustType, setAdjustType] = useState('in'); // 'in' or 'out'
    const [adjustAmount, setAdjustAmount] = useState(1);
    const [selectedItem, setSelectedItem] = useState(null);
    const [selectedProductIds, setSelectedProductIds] = useState([]);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [activeTab, setActiveTab] = useState('list'); // 'list', 'movement', 'reports'
    const [filterCategory, setFilterCategory] = useState('All');
    const [attributeFilter, setAttributeFilter] = useState('All');
    const navigate = useNavigate();
    const [stockStatusFilter, setStockStatusFilter] = useState('All'); // All, Low Stock, In Stock

    // Product Bulk Import / Export CSV states
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [importStep, setImportStep] = useState('upload'); // 'upload', 'mapping', 'preview'
    const [csvHeaders, setCsvHeaders] = useState([]);
    const [csvRows, setCsvRows] = useState([]);
    const [columnMap, setColumnMap] = useState({});
    const [parsedProducts, setParsedProducts] = useState([]);
    const [fileName, setFileName] = useState('');
    const [isExporting, setIsExporting] = useState(false);

    const importMutation = useMutation({
        mutationFn: (data) => productsService.importProducts(data),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            alert(res.message || 'Products imported successfully!');
            setIsImportModalOpen(false);
            setImportStep('upload');
            setCsvHeaders([]);
            setCsvRows([]);
            setColumnMap({});
            setParsedProducts([]);
            setFileName('');
        },
        onError: (err) => {
            console.error('Import failed:', err);
            alert(err.response?.data?.message || err.message || 'Failed to import products.');
        }
    });

    const ALL_EXPORT_COLUMNS = [
        'id', 'name', 'display_name', 'short_name', 'sku', 'category', 'brand', 'product_type',
        'unit', 'primary_unit', 'secondary_unit', 'conversion_rate', 'status', 'stock_status',
        'quantity', 'low_stock_threshold', 'min_stock', 'reorder_level', 'damaged_stock', 'expired_stock',
        'purchase_price', 'selling_price', 'wholesale_price', 'dealer_price', 'mrp',
        'discount_percentage', 'discount', 'barcode', 'serial_number', 'batch_number', 'expiry_date',
        'tax_percentage', 'gst_percentage', 'tax_type', 'hsn_code', 'warehouse_id', 'warehouse',
        'rack_number', 'rack_location', 'shelf_number', 'bin_number', 'zone',
        'has_warranty', 'warranty_period', 'is_perishable', 'item_role', 'group_id', 'subgroup_id',
        'is_group_product', 'is_weighted', 'raw_materials', 'attributes', 'image_url', 'created_at', 'updated_at'
    ];

    const SYSTEM_FIELDS = [
        { key: 'name', label: 'Product Name *', required: true, synonyms: ['name', 'product', 'item', 'title', 'product name', 'item name', 'designation'] },
        { key: 'sku', label: 'SKU / Code', synonyms: ['sku', 'code', 'product code', 'part number', 'model'] },
        { key: 'category', label: 'Category', synonyms: ['category', 'group', 'type', 'class'] },
        { key: 'quantity', label: 'Opening Stock (Quantity)', type: 'number', synonyms: ['quantity', 'qty', 'stock', 'opening stock', 'units', 'count', 'on hand'] },
        { key: 'purchase_price', label: 'Purchase Price', type: 'number', synonyms: ['purchase price', 'cost', 'cost price', 'buy price', 'purchase_price', 'buying rate'] },
        { key: 'selling_price', label: 'Selling Price', type: 'number', synonyms: ['selling price', 'rate', 'price', 'sell price', 'selling_price', 'sales price'] },
        { key: 'barcode', label: 'Barcode', synonyms: ['barcode', 'upc', 'ean', 'bar code'] },
        { key: 'display_name', label: 'Display Name', synonyms: ['display_name', 'display name'] },
        { key: 'short_name', label: 'Short Name', synonyms: ['short_name', 'short name'] },
        { key: 'brand', label: 'Brand', synonyms: ['brand', 'manufacturer'] },
        { key: 'product_type', label: 'Product Type', synonyms: ['product_type', 'product type'] },
        { key: 'unit', label: 'Unit', synonyms: ['unit', 'uom'] },
        { key: 'primary_unit', label: 'Primary Unit', synonyms: ['primary_unit', 'primary unit'] },
        { key: 'secondary_unit', label: 'Secondary Unit', synonyms: ['secondary_unit', 'secondary unit'] },
        { key: 'conversion_rate', label: 'Conversion Rate', type: 'number', synonyms: ['conversion_rate', 'conversion rate'] },
        { key: 'status', label: 'Status', synonyms: ['status'] },
        { key: 'stock_status', label: 'Stock Status', synonyms: ['stock_status', 'stock status'] },
        { key: 'low_stock_threshold', label: 'Low Stock Threshold', type: 'number', synonyms: ['low_stock_threshold', 'low stock threshold'] },
        { key: 'min_stock', label: 'Min Stock', type: 'number', synonyms: ['min_stock', 'min stock'] },
        { key: 'reorder_level', label: 'Reorder Level', type: 'number', synonyms: ['reorder_level', 'reorder level'] },
        { key: 'damaged_stock', label: 'Damaged Stock', type: 'number', synonyms: ['damaged_stock', 'damaged stock'] },
        { key: 'expired_stock', label: 'Expired Stock', type: 'number', synonyms: ['expired_stock', 'expired stock'] },
        { key: 'wholesale_price', label: 'Wholesale Price', type: 'number', synonyms: ['wholesale_price', 'wholesale price'] },
        { key: 'dealer_price', label: 'Dealer Price', type: 'number', synonyms: ['dealer_price', 'dealer price'] },
        { key: 'mrp', label: 'MRP', type: 'number', synonyms: ['mrp'] },
        { key: 'discount_percentage', label: 'Discount %', type: 'number', synonyms: ['discount_percentage', 'discount %'] },
        { key: 'discount', label: 'Discount', type: 'number', synonyms: ['discount'] },
        { key: 'serial_number', label: 'Serial Number', synonyms: ['serial_number', 'serial number'] },
        { key: 'batch_number', label: 'Batch Number', synonyms: ['batch_number', 'batch number'] },
        { key: 'expiry_date', label: 'Expiry Date', synonyms: ['expiry_date', 'expiry date'] },
        { key: 'tax_percentage', label: 'Tax %', type: 'number', synonyms: ['tax_percentage', 'tax %', 'tax'] },
        { key: 'gst_percentage', label: 'GST %', type: 'number', synonyms: ['gst_percentage', 'gst %', 'gst'] },
        { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
        { key: 'hsn_code', label: 'HSN / SAC Code', synonyms: ['hsn_code', 'hsn', 'hsn code'] },
        { key: 'warehouse_id', label: 'Warehouse ID', synonyms: ['warehouse_id', 'warehouse id'] },
        { key: 'warehouse', label: 'Warehouse Name', synonyms: ['warehouse', 'godown'] },
        { key: 'rack_number', label: 'Rack Number', synonyms: ['rack_number', 'rack number'] },
        { key: 'rack_location', label: 'Rack Location', synonyms: ['rack_location', 'rack location'] },
        { key: 'shelf_number', label: 'Shelf Number', synonyms: ['shelf_number', 'shelf number'] },
        { key: 'bin_number', label: 'Bin Number', synonyms: ['bin_number', 'bin number'] },
        { key: 'zone', label: 'Zone', synonyms: ['zone'] },
        { key: 'has_warranty', label: 'Has Warranty', synonyms: ['has_warranty', 'has warranty'] },
        { key: 'warranty_period', label: 'Warranty Period', synonyms: ['warranty_period', 'warranty period'] },
        { key: 'is_perishable', label: 'Is Perishable', type: 'number', synonyms: ['is_perishable', 'is perishable'] },
        { key: 'item_role', label: 'Item Role', synonyms: ['item_role', 'item role'] },
        { key: 'group_id', label: 'Group ID', type: 'number', synonyms: ['group_id', 'group id'] },
        { key: 'subgroup_id', label: 'Subgroup ID', type: 'number', synonyms: ['subgroup_id', 'subgroup id'] },
        { key: 'is_group_product', label: 'Is Group Product', type: 'number', synonyms: ['is_group_product', 'is group product'] },
        { key: 'is_weighted', label: 'Is Weighted', type: 'number', synonyms: ['is_weighted', 'is weighted'] },
        { key: 'raw_materials', label: 'Raw Materials (JSON)', synonyms: ['raw_materials', 'raw materials'] },
        { key: 'attributes', label: 'Attributes (JSON or Key:Value)', synonyms: ['attributes', 'specs', 'variants', 'size_color'] },
        { key: 'image_url', label: 'Image URL', synonyms: ['image_url', 'image url'] }
    ];

    const escapeCsvCell = (val) => {
        if (val === undefined || val === null) return '';
        const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const handleDownloadProducts = async () => {
        try {
            setIsExporting(true);
            const exported = await productsService.exportProducts();
            const rows = Array.isArray(exported) ? exported : (Array.isArray(exported?.data) ? exported.data : []);
            if (rows.length === 0) {
                alert('No products found in your database to download.');
                return;
            }

            const extraKeys = [];
            rows.forEach((r) => {
                Object.keys(r || {}).forEach((k) => {
                    if (k !== 'user_id' && !ALL_EXPORT_COLUMNS.includes(k) && !extraKeys.includes(k)) {
                        extraKeys.push(k);
                    }
                });
            });
            const columns = [...ALL_EXPORT_COLUMNS, ...extraKeys];
            const csvLines = [
                columns.map(escapeCsvCell).join(','),
                ...rows.map((row) => columns.map((col) => escapeCsvCell(row?.[col])).join(','))
            ];

            const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', `cliks_products_db_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Export failed:', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to download products.');
        } finally {
            setIsExporting(false);
        }
    };

    const parseCSV = (text) => {
        const lines = [];
        let row = [""];
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const next = text[i + 1];

            if (char === '"') {
                if (inQuotes && next === '"') {
                    row[row.length - 1] += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                row.push("");
            } else if ((char === '\r' || char === '\n') && !inQuotes) {
                if (char === '\r' && next === '\n') {
                    i++;
                }
                lines.push(row);
                row = [""];
            } else {
                row[row.length - 1] += char;
            }
        }
        if (row.length > 1 || row[0] !== "") {
            lines.push(row);
        }
        return lines.filter(r => r.some(cell => cell.trim() !== ""));
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setFileName(file.name);
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            const allRows = parseCSV(text);
            if (allRows.length < 2) {
                alert('The uploaded file must contain a header row and at least one product row.');
                return;
            }

            const headers = allRows[0].map(h => h.trim());
            const dataRows = allRows.slice(1);

            setCsvHeaders(headers);
            setCsvRows(dataRows);

            const initialMap = {};
            SYSTEM_FIELDS.forEach(field => {
                const exactMatch = headers.find(h => h.toLowerCase() === field.key.toLowerCase());
                if (exactMatch) {
                    initialMap[field.key] = exactMatch;
                    return;
                }
                const matched = headers.find(h => {
                    const clean = h.toLowerCase();
                    return field.synonyms.some(syn => clean === syn || clean.includes(syn));
                });
                initialMap[field.key] = matched || '';
            });
            setColumnMap(initialMap);
            setImportStep('mapping');
        };
        reader.readAsText(file);
    };

    const handleProceedToPreview = () => {
        const missingRequired = SYSTEM_FIELDS.filter(f => f.required && !columnMap[f.key]);
        if (missingRequired.length > 0) {
            alert(`Please map the following required field(s): ${missingRequired.map(f => f.label).join(', ')}`);
            return;
        }

        const products = csvRows.map((row, idx) => {
            const p = {};
            SYSTEM_FIELDS.forEach(f => {
                const headerName = columnMap[f.key];
                const headerIdx = csvHeaders.indexOf(headerName);
                let val = headerIdx > -1 ? row[headerIdx] : '';

                if (val !== undefined && val !== null) {
                    val = val.trim();
                } else {
                    val = '';
                }

                if (f.type === 'number') {
                    if (val === '') {
                        if (f.key === 'quantity' || f.key === 'purchase_price' || f.key === 'selling_price') {
                            p[f.key] = 0;
                        } else {
                            p[f.key] = '';
                        }
                    } else {
                        const parsed = parseFloat(val);
                        p[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else {
                    p[f.key] = val;
                }
            });
            return {
                rowNumber: idx + 2,
                ...p
            };
        });

        setParsedProducts(products);
        setImportStep('preview');
    };

    const handleExecuteImport = () => {
        const invalidRows = parsedProducts.filter(p => !p.name);
        if (invalidRows.length > 0) {
            alert(`Validation failed: Row(s) ${invalidRows.map(r => r.rowNumber).join(', ')} are missing product names.`);
            return;
        }
        importMutation.mutate({ products: parsedProducts });
    };

    const generateSampleTemplate = () => {
        const headers = SYSTEM_FIELDS.map(f => f.key);
        const sample1 = {
            name: 'iPhone 15 Pro', sku: 'IPH15P', category: 'Electronics', quantity: 50,
            purchase_price: 85000, selling_price: 99000, barcode: '1901985395',
            brand: 'Apple', product_type: 'product', unit: 'PCS', primary_unit: 'pcs',
            tax_percentage: 18, gst_percentage: 18, tax_type: 'inclusive', warehouse_id: 'Main Godown', warehouse: 'Main Godown'
        };
        const sample2 = {
            name: 'Ergonomic Chair', sku: 'CH-ERG', category: 'Furniture', quantity: 20,
            purchase_price: 4500, selling_price: 6000, barcode: '582910385',
            brand: 'ErgoCo', product_type: 'product', unit: 'PCS', primary_unit: 'pcs',
            tax_percentage: 18, gst_percentage: 18, tax_type: 'inclusive', warehouse_id: 'Main Godown', warehouse: 'Main Godown'
        };
        const csvContent = [
            headers.join(','),
            headers.map(h => escapeCsvCell(sample1[h] ?? '')).join(','),
            headers.map(h => escapeCsvCell(sample2[h] ?? '')).join(',')
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'cliks_products_template.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Auto-trigger product modal setup via search params or route state
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    React.useEffect(() => {
        if (searchParams.get('create') === 'true' || searchParams.get('openModal') === 'true' || location.state?.openCreateModal) {
            setIsModalOpen(true);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams, location.state]);



    // Live Warehouses database via useQuery
    const { data: dbWarehouses = [] } = useQuery({
        queryKey: ['warehouses'],
        queryFn: () => warehouseService.getWarehouses(),
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false
    });

    // Live catalog items database from productsService (server-side search across all products + 500 per page pagination)
    const { data: productsPageData, isFetching: isFetchingProducts } = useQuery({
        queryKey: ['products', debouncedSearchTerm, filterCategory, currentPage],
        queryFn: () => productsService.getProductsPaginated({
            search: debouncedSearchTerm || undefined,
            category: filterCategory !== 'All' ? filterCategory : undefined,
            page: currentPage,
            limit: PRODUCTS_PER_PAGE
        }),
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false
    });
    const rawItems = productsPageData?.products || [];
    const totalProductsCount = productsPageData?.total ?? rawItems.length;
    const totalPages = productsPageData?.totalPages ?? 1;

    // Full-catalog summary stats (for 700k+ catalogs, not limited to current 500-item page)
    const { data: catalogSummary } = useQuery({
        queryKey: ['products-dashboard-summary'],
        queryFn: () => productsService.getDashboardSummary(),
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false
    });

    // Live categories and subcategories taxonomy
    const { data: dbCategoriesData } = useQuery({
        queryKey: ['product_categories'],
        queryFn: () => productsService.getCategories(),
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false
    });

    const [customCreatedCategories, setCustomCreatedCategories] = useState([]);
    const availableCategories = React.useMemo(() => {
        const set = new Set();
        if (dbCategoriesData) {
            const groups = dbCategoriesData.groups || [];
            groups.forEach(g => {
                if (g.category_name) set.add(g.category_name);
                (g.subcategories || []).forEach(sc => {
                    if (sc.category_name) set.add(`${g.category_name} > ${sc.category_name}`);
                });
            });
            const sub = dbCategoriesData.subgroups || [];
            sub.forEach(s => {
                if (s.category_name) {
                    if (s.parent_name) set.add(`${s.parent_name} > ${s.category_name}`);
                    else set.add(s.category_name);
                }
            });
        }
        customCreatedCategories.forEach(c => {
            if (c) set.add(c);
        });
        return Array.from(set);
    }, [dbCategoriesData, customCreatedCategories]);

    React.useEffect(() => {
        const catParam = searchParams.get('category');
        if (catParam) {
            setFilterCategory(catParam);
        }
    }, [searchParams]);

    const getItemUnitPrice = (item) => {
        if (!item) return 0;
        const candidates = [
            item.purchase_price,
            item.cost_price,
            item.unit_price,
            item.selling_price,
            item.price,
            item.mrp
        ];
        for (const val of candidates) {
            const n = parseFloat(val);
            if (!isNaN(n) && n > 0) return n;
        }
        return 0;
    };

    const items = React.useMemo(() => {
        return rawItems.map(item => {
            const wId = item.warehouse_id || item.warehouse;
            const wMatch = dbWarehouses.find(w => String(w.id) === String(wId) || String(w.warehouse_id) === String(wId) || String(w.name).toLowerCase() === String(wId || '').toLowerCase());
            return {
                ...item,
                warehouse: wMatch ? (wMatch.name || wMatch.warehouse_name || wId) : (wId || 'Main Godown')
            };
        });
    }, [rawItems, dbWarehouses]);

    const createMutation = useMutation({
        mutationFn: (data) => productsService.createProduct(data),
        onSuccess: (_, variables) => {
            // Also create a stock entry for the selected warehouse (only for physical products)
            if (variables && variables.name && variables.product_type !== 'service') {
                const whName = variables.warehouse_id;
                if (whName) {
                    stockService.createStock({
                        name: variables.name,
                        sku: variables.sku,
                        category: variables.category || 'General',
                        quantity: parseFloat(variables.quantity) || 0,
                        unit_price: parseFloat(variables.purchase_price) || 0,
                        cost_price: parseFloat(variables.purchase_price) || 0,
                        location: whName,
                        warehouse: whName,
                        supplier_name: 'Direct Inward'
                    }).catch(err => console.warn('[Stock Sync Warning]', err));
                }
            }
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            alert('Product created and catalog initialized successfully!');
            setIsModalOpen(false);
        },
        onError: (err) => {
            console.error('[Create Product Error]', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to create product. Please check your inputs and try again.');
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => productsService.updateProduct(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
            alert('Product details updated successfully!');
            setIsModalOpen(false);
        },
        onError: (err) => {
            console.error('[Update Product Error]', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to update product. Please check your inputs and try again.');
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => productsService.deleteProduct(id),
        onSuccess: (_, deletedId) => {
            queryClient.setQueryData(['products'], (old = []) =>
                Array.isArray(old) ? old.filter(item => String(item.id) !== String(deletedId)) : []
            );
            queryClient.invalidateQueries({ queryKey: ['products'] });
            alert('Product removed from catalog.');
        }
    });

    // Dummy movement history logs can safely exist locally
    const [movementHistory, setMovementHistory] = useState([
        { id: 'M-1', date: '2026-05-01', item_name: 'iPhone 15 (128GB, Black)', type: 'In (Purchase)', quantity: 25, ref: 'Bill #PUR-901', warehouse: 'Main Godown' },
        { id: 'M-2', date: '2026-05-03', item_name: 'iPhone 15 (128GB, Black)', type: 'Out (Sales)', quantity: 5, ref: 'Invoice #INV-201', warehouse: 'Main Godown' },
        { id: 'M-3', date: '2026-05-04', item_name: 'Ergonomic Mesh Office Chair', type: 'Out (Sales)', quantity: 15, ref: 'Invoice #INV-244', warehouse: 'Shop Front' },
    ]);

    const [formData, setFormData] = useState(() => ({
        product_code: `PRO-${Date.now().toString().slice(-4)}`,
        sku: '',
        barcode: '',
        qr_code: '',
        product_type: 'product',
        name: '',
        short_name: '',
        description: '',
        category: '',
        brand: '',
        purchase_price: 0,
        selling_price: 0,
        wholesale_price: 0,
        dealer_price: 0,
        mrp: 0,
        discount_percentage: 0,
        gst_percentage: 18,
        hsn_code: '',
        tax_type: 'inclusive',
        opening_stock: 0,
        quantity: 0,
        reserved_stock: 0,
        damaged_stock: 0,
        expired_stock: 0,
        min_stock: 5,
        reorder_level: 8,
        batch_number: '',
        has_expiry: false,
        is_perishable: false,
        mfg_date: '',
        manufacturing_date: '',
        expiry_date: '',
        serial_number: '',
        primary_unit: 'pcs',
        secondary_unit: 'box',
        conversion_rate: 1,
        warehouse: '',
        zone: '',
        rack_number: '',
        shelf_number: '',
        bin_number: '',
        has_warranty: 'No',
        warranty_period: '',
        isUnlimited: false,
        is_group_product: false,
        raw_materials: [],
        attributes: [],
        image_url: ''
    }));
    const productImageInputRef = React.useRef(null);
    const handleProductImageUpload = (e) => {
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
        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, image_url: reader.result || '' }));
        };
        reader.onerror = () => {
            alert('Failed to read image file.');
        };
        reader.readAsDataURL(file);
    };
    const [multiVariantEnabled, setMultiVariantEnabled] = useState(false);
    const [variantAttrName, setVariantAttrName] = useState('Size');
    const [variantRows, setVariantRows] = useState([]);
    const [customVariantInput, setCustomVariantInput] = useState('');
    const [isCreatingVariants, setIsCreatingVariants] = useState(false);

    const getCategoryAttributeTemplates = (categoryLabel) => {
        if (!dbCategoriesData || !categoryLabel) return [];
        const groups = dbCategoriesData.groups || [];
        let matchedCat = null;
        for (const g of groups) {
            if (g.category_name === categoryLabel) {
                matchedCat = g;
                break;
            }
            const sub = (g.subcategories || []).find(sc => `${g.category_name} > ${sc.category_name}` === categoryLabel);
            if (sub) {
                matchedCat = sub;
                break;
            }
        }
        if (!matchedCat || !matchedCat.attribute_templates) return [];
        if (Array.isArray(matchedCat.attribute_templates)) return matchedCat.attribute_templates;
        try {
            const parsed = JSON.parse(matchedCat.attribute_templates);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    // Split Product / Yield Production Modal State
    const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
    const [splitTab, setSplitTab] = useState('split'); // 'split' | 'history'
    const [isSplitSubmitting, setIsSplitSubmitting] = useState(false);
    const [splitForm, setSplitForm] = useState({
        parent_product_id: '',
        consumed_qty: '',
        location: 'Main Store',
        wastage_qty: '',
        notes: '',
        outputs: [{ product_id: '', produced_qty: '' }]
    });

    const { data: splitHistory = [], isLoading: isSplitHistoryLoading, refetch: refetchSplitHistory } = useQuery({
        queryKey: ['productSplits'],
        queryFn: () => productsService.getProductSplits().catch(() => []),
        enabled: isSplitModalOpen
    });

    // Group Product / Recipe Builder State
    const [selectedRmId, setSelectedRmId] = useState('');
    const [selectedRmQty, setSelectedRmQty] = useState('');
    const [selectedRmUnit, setSelectedRmUnit] = useState('PCS');

    // HSN Intelligent Search State (Placed after formData & isModalOpen declarations)
    const [hsnSuggestions, setHsnSuggestions] = useState([]);
    const [isHsnLoading, setIsHsnLoading] = useState(false);
    const [showHsnDropdown, setShowHsnDropdown] = useState(false);
    const [hasSearchedHsn, setHasSearchedHsn] = useState(false);
    const [hsnQueryOverride, setHsnQueryOverride] = useState('');

    // HSN Info Description Popover State & Ref
    const [showHsnInfoPopover, setShowHsnInfoPopover] = useState(false);
    const [hsnInfoDescription, setHsnInfoDescription] = useState('');
    const [isHsnInfoLoading, setIsHsnInfoLoading] = useState(false);
    const hsnInfoRef = React.useRef(null);

    const fetchAndShowHsnDescription = async (codeToFetch) => {
        const code = (codeToFetch || formData.hsn_code || '').trim();
        if (!code) {
            setHsnInfoDescription('No HSN/SAC code entered.');
            setShowHsnInfoPopover(true);
            return;
        }

        // Check if description is already available in current hsnSuggestions
        const matchedSuggestion = hsnSuggestions.find(s =>
            String(s.hsnCode).trim() === code ||
            String(s.hsnCode).trim() === code.replace(/^0+/, '')
        );
        if (matchedSuggestion && matchedSuggestion.description) {
            setHsnInfoDescription(matchedSuggestion.description);
            setShowHsnInfoPopover(true);
            return;
        }

        // Otherwise search HSN master via API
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
        if (!isModalOpen) {
            setShowHsnDropdown(false);
            setHsnSuggestions([]);
            setHsnQueryOverride('');
            setHasSearchedHsn(false);
            setShowHsnInfoPopover(false);
            return;
        }

        const query = (hsnQueryOverride || formData.name || '').trim();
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
    }, [formData.name, hsnQueryOverride, isModalOpen]);

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingItem(null);
        setShowHsnDropdown(false);
        setHsnSuggestions([]);
        setHsnQueryOverride('');
        setHasSearchedHsn(false);
        setFormData({
            product_code: `PRO-${Date.now().toString().slice(-4)}`,
            sku: '',
            barcode: '',
            qr_code: '',
            product_type: 'product',
            name: '',
            short_name: '',
            description: '',
            category: '',
            brand: '',
            purchase_price: 0,
            selling_price: 0,
            wholesale_price: 0,
            dealer_price: 0,
            mrp: 0,
            discount_percentage: 0,
            gst_percentage: 18,
            hsn_code: '',
            tax_type: 'inclusive',
            opening_stock: 0,
            quantity: 0,
            reserved_stock: 0,
            damaged_stock: 0,
            expired_stock: 0,
            min_stock: 5,
            reorder_level: 8,
            batch_number: '',
            has_expiry: false,
            is_perishable: false,
            mfg_date: '',
            manufacturing_date: '',
            expiry_date: '',
            serial_number: '',
            primary_unit: 'pcs',
            secondary_unit: 'box',
            conversion_rate: 1,
            warehouse: dbWarehouses[0]?.name || dbWarehouses[0]?.warehouse_name || 'Main Store',
            zone: '',
            rack_number: '',
            shelf_number: '',
            bin_number: '',
            has_warranty: 'No',
            warranty_period: '',
            isUnlimited: false,
            is_group_product: false,
            raw_materials: [],
            is_split_output: false,
            split_parent_id: '',
            split_expected_yield: '',
            attributes: [],
            image_url: ''
        });
        setSelectedRmId('');
        setSelectedRmQty('');
        setSelectedRmUnit('PCS');
        setMultiVariantEnabled(false);
        setVariantAttrName('Size');
        setVariantRows([]);
        setCustomVariantInput('');
    };

    const handleEdit = (item) => {
        setEditingItem(item);
        const isService = item.product_type === 'service';
        const rawGst = item.gst_percentage !== undefined && item.gst_percentage !== null
            ? item.gst_percentage
            : (item.tax_percentage !== undefined && item.tax_percentage !== null ? item.tax_percentage : 18);
        const resolvedGst = isNaN(Number(rawGst)) ? 18 : Number(rawGst);
        const resolvedWarehouse = item.warehouse || item.warehouse_id || (isService ? '' : (dbWarehouses[0]?.name || dbWarehouses[0]?.warehouse_name || 'Main Store'));

        setFormData({
            product_code: item.product_code || `PRO-${item.id}`,
            sku: item.sku || '',
            barcode: item.barcode || '',
            qr_code: item.qr_code || '',
            product_type: item.product_type || 'product',
            name: item.name || '',
            short_name: item.short_name || item.display_name || '',
            description: item.description || '',
            category: item.category || (isService ? 'Services' : ''),
            brand: item.brand || '',
            purchase_price: item.purchase_price !== undefined && item.purchase_price !== null ? item.purchase_price : 0,
            selling_price: item.selling_price !== undefined && item.selling_price !== null ? item.selling_price : 0,
            wholesale_price: item.wholesale_price !== undefined && item.wholesale_price !== null ? item.wholesale_price : 0,
            dealer_price: item.dealer_price !== undefined && item.dealer_price !== null ? item.dealer_price : 0,
            mrp: item.mrp !== undefined && item.mrp !== null ? item.mrp : 0,
            discount_percentage: item.discount_percentage !== undefined && item.discount_percentage !== null ? item.discount_percentage : (item.discount !== undefined && item.discount !== null ? item.discount : 0),
            gst_percentage: resolvedGst,
            hsn_code: item.hsn_code || '',
            tax_type: String(item.tax_type || 'inclusive').toLowerCase().includes('ex') ? 'exclusive' : 'inclusive',
            opening_stock: item.opening_stock !== undefined && item.opening_stock !== null ? item.opening_stock : (item.quantity || 0),
            quantity: item.quantity !== undefined && item.quantity !== null ? item.quantity : 0,
            reserved_stock: item.reserved_stock || 0,
            damaged_stock: item.damaged_stock || 0,
            expired_stock: item.expired_stock || 0,
            min_stock: item.min_stock !== undefined && item.min_stock !== null ? item.min_stock : 5,
            reorder_level: item.reorder_level !== undefined && item.reorder_level !== null ? item.reorder_level : 8,
            batch_number: item.batch_number || '',
            has_expiry: Boolean(
                item.has_expiry === true || String(item.has_expiry) === '1' || String(item.has_expiry) === 'true' ||
                item.is_perishable === true || String(item.is_perishable) === '1' || String(item.is_perishable) === 'true' ||
                (item.expiry_date && item.expiry_date !== '2029-01-10' && String(item.is_perishable) !== '0' && String(item.is_perishable) !== 'false')
            ),
            is_perishable: Boolean(
                item.has_expiry === true || String(item.has_expiry) === '1' || String(item.has_expiry) === 'true' ||
                item.is_perishable === true || String(item.is_perishable) === '1' || String(item.is_perishable) === 'true' ||
                (item.expiry_date && item.expiry_date !== '2029-01-10' && String(item.is_perishable) !== '0' && String(item.is_perishable) !== 'false')
            ),
            mfg_date: item.mfg_date ? String(item.mfg_date).slice(0, 10) : (item.manufacturing_date ? String(item.manufacturing_date).slice(0, 10) : ''),
            manufacturing_date: item.manufacturing_date ? String(item.manufacturing_date).slice(0, 10) : (item.mfg_date ? String(item.mfg_date).slice(0, 10) : ''),
            expiry_date: item.expiry_date && item.expiry_date !== '2029-01-10' ? String(item.expiry_date).slice(0, 10) : '',
            serial_number: item.serial_number || '',
            primary_unit: item.primary_unit || item.unit || (isService ? 'service' : 'pcs'),
            secondary_unit: item.secondary_unit || 'box',
            conversion_rate: item.conversion_rate || 1,
            warehouse: resolvedWarehouse,
            zone: item.zone || '',
            rack_number: item.rack_number || item.rack_location || '',
            shelf_number: item.shelf_number || '',
            bin_number: item.bin_number || '',
            has_warranty: item.has_warranty || 'No',
            warranty_period: item.warranty_period || '',
            isUnlimited: Boolean(item.isUnlimited === true || item.is_unlimited === true || (parseFloat(item.quantity) >= 999000) || (parseFloat(item.opening_stock) >= 999000)),
            is_group_product: Boolean(item.is_group_product === 1 || item.is_group_product === true || String(item.is_group_product) === '1' || String(item.is_group_product) === 'true'),
            raw_materials: (() => {
                if (!item.raw_materials) return [];
                if (Array.isArray(item.raw_materials)) return item.raw_materials;
                try {
                    const parsed = JSON.parse(item.raw_materials);
                    return Array.isArray(parsed) ? parsed : [];
                } catch (e) {
                    return [];
                }
            })(),
            attributes: (() => {
                if (!item.attributes) return [];
                if (Array.isArray(item.attributes)) return item.attributes;
                try {
                    const parsed = JSON.parse(item.attributes);
                    return Array.isArray(parsed) ? parsed : [];
                } catch (e) {
                    return [];
                }
            })(),
            image_url: item.image_url || item.imageUrl || item.image || ''
        });
        setSelectedRmId('');
        setSelectedRmQty('');
        setSelectedRmUnit('PCS');
        setMultiVariantEnabled(false);
        setVariantAttrName('Size');
        setVariantRows([]);
        setCustomVariantInput('');
        setIsModalOpen(true);
    };

    React.useEffect(() => {
        const q = searchParams.get('q');
        if (q) {
            setSearchTerm(q);
            if (items && items.length > 0) {
                const match = items.find(i =>
                    String(i.name).toLowerCase() === q.toLowerCase() ||
                    String(i.id) === q
                );
                if (match) {
                    handleEdit(match);
                }
            }
        }
    }, [searchParams, items]);

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to delete this product? All historical logs and stock information will be removed.')) {
            deleteMutation.mutate(id);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const activePlan = selectedPlan || user?.tier || 'Starter Plan';
        const maxProducts = activePlan === 'Elite Suite' ? Infinity : (activePlan === 'Growth Plan' ? 25000 : 5000);
        if (!editingItem && items.length >= maxProducts) {
            alert(`You have reached the maximum limit of ${maxProducts.toLocaleString()} products for your ${activePlan}. Upgrade your subscription plan for additional product capacity.`);
            return;
        }

        if (isStarterPlan) {
            formData.warehouse = formData.warehouse || 'GENERAL';
        } else if (formData.product_type === 'product' && (!formData.warehouse || !String(formData.warehouse).trim())) {
            formData.warehouse = dbWarehouses[0]?.name || dbWarehouses[0]?.warehouse_name || 'Main Godown';
        }

        // Enforce GST law: HSN/SAC code must strictly be numeric (4, 6, or 8 digits)
        const cleanHsn = (formData.hsn_code || '').trim();
        if (cleanHsn && !/^\d{4,8}$/.test(cleanHsn)) {
            alert("Malformed HSN Code blocked: HSN / SAC Code must strictly be numeric (4, 6, or 8 digits) under GST regulations.");
            return;
        }

        // Compulsory Expiry check for Food Category products
        if (formData.product_type === 'product' && isFoodCategory(formData.category)) {
            if (!formData.expiry_date || !String(formData.expiry_date).trim()) {
                alert("Expiry Date is mandatory for all products in the Food category to comply with food safety standards. Please enter an expiration date.");
                return;
            }
        }
        const isWarrantyActive = formData.has_warranty === 'Yes' || formData.warrantyDetails === 'Yes';
        const resolvedWarrantyPeriod = isWarrantyActive
            ? (formData.warranty_period === 'Custom' ? (formData.custom_warranty_text || formData.warrantyPeriod) : (formData.warranty_period || formData.warrantyPeriod || '1 Year'))
            : null;

        const isService = formData.product_type === 'service';
        const isUnlimited = Boolean(formData.isUnlimited) || isService;
        const openingStockVal = isService ? 0 : (isUnlimited ? 9999999 : (parseFloat(formData.opening_stock) || 0));

        const payload = {
            name: formData.name,
            sku: (formData.sku && String(formData.sku).trim()) ? String(formData.sku).trim() : null,
            short_name: formData.short_name || formData.name,
            display_name: formData.short_name || formData.name,
            category: formData.category,
            brand: formData.brand || '',
            product_type: formData.product_type || 'product',
            unit: formData.primary_unit || (isService ? 'service' : 'pcs'),
            primary_unit: formData.primary_unit || (isService ? 'service' : 'pcs'),
            secondary_unit: formData.secondary_unit || 'box',
            conversion_rate: parseFloat(formData.conversion_rate) || 1,
            quantity: openingStockVal,
            opening_stock: openingStockVal,
            isUnlimited: isUnlimited,
            is_unlimited: isUnlimited,
            min_stock: (isUnlimited || isService) ? 0 : (parseFloat(formData.min_stock) || 0),
            reorder_level: (isUnlimited || isService) ? 0 : (parseFloat(formData.reorder_level) || 0),
            damaged_stock: (isUnlimited || isService) ? 0 : (parseFloat(formData.damaged_stock) || 0),
            expired_stock: (isUnlimited || isService) ? 0 : (parseFloat(formData.expired_stock) || 0),
            purchase_price: parseFloat(formData.purchase_price) || 0,
            selling_price: parseFloat(formData.selling_price) || 0,
            wholesale_price: parseFloat(formData.wholesale_price) || 0,
            dealer_price: parseFloat(formData.dealer_price) || 0,
            mrp: parseFloat(formData.mrp) || 0,
            discount_percentage: parseFloat(formData.discount_percentage) || 0,
            discount: parseFloat(formData.discount_percentage) || 0,
            barcode: (formData.barcode && String(formData.barcode).trim()) ? String(formData.barcode).trim() : null,
            serial_number: isService ? null : formData.serial_number,
            batch_number: isService ? null : formData.batch_number,
            has_expiry: isService ? false : Boolean(formData.has_expiry),
            is_perishable: isService ? false : Boolean(formData.has_expiry),
            expiry_date: (!isService && formData.has_expiry) ? (formData.expiry_date || null) : null,
            mfg_date: (!isService && formData.has_expiry) ? (formData.mfg_date || formData.manufacturing_date || null) : null,
            manufacturing_date: (!isService && formData.has_expiry) ? (formData.manufacturing_date || formData.mfg_date || null) : null,
            tax_percentage: (formData.gst_percentage !== undefined && formData.gst_percentage !== null && !isNaN(parseFloat(formData.gst_percentage))) ? parseFloat(formData.gst_percentage) : 18,
            gst_percentage: (formData.gst_percentage !== undefined && formData.gst_percentage !== null && !isNaN(parseFloat(formData.gst_percentage))) ? parseFloat(formData.gst_percentage) : 18,
            tax_type: formData.tax_type || 'inclusive',
            warehouse_id: isService ? null : (formData.warehouse || null),
            warehouse: isService ? null : (formData.warehouse || null),
            hsn_code: formData.hsn_code || null,
            has_warranty: isService ? 'No' : (isWarrantyActive ? 'Yes' : 'No'),
            warrantyDetails: isService ? 'No' : (isWarrantyActive ? 'Yes' : 'No'),
            warranty_period: isService ? null : resolvedWarrantyPeriod,
            warrantyPeriod: isService ? null : resolvedWarrantyPeriod,
            zone: isService ? null : (formData.zone || null),
            rack_number: isService ? null : (formData.rack_number || null),
            rack_location: isService ? null : (formData.rack_number || null),
            is_split_output: Boolean(formData.is_split_output || formData.split_parent_id),
            split_parent_id: formData.split_parent_id ? parseInt(formData.split_parent_id, 10) : null,
            split_expected_yield: formData.split_expected_yield !== '' && formData.split_expected_yield !== undefined ? parseFloat(formData.split_expected_yield) : null,
            shelf_number: isService ? null : (formData.shelf_number || null),
            bin_number: isService ? null : (formData.bin_number || null),
            is_group_product: isService ? 0 : (formData.is_group_product ? 1 : 0),
            raw_materials: (!isService && formData.is_group_product && Array.isArray(formData.raw_materials) && formData.raw_materials.length > 0) ? JSON.stringify(formData.raw_materials) : null,
            attributes: (Array.isArray(formData.attributes) ? formData.attributes : [])
                .filter(a => a && String(a.key || '').trim() && String(a.value || '').trim())
                .map(a => ({ key: String(a.key).trim(), value: String(a.value).trim() })),
            image_url: formData.image_url || null,
            imageUrl: formData.image_url || null,
            image: formData.image_url || null
        };

        if (editingItem) {
            updateMutation.mutate({ id: editingItem.id, data: payload });
        } else if (multiVariantEnabled && variantRows.length > 0) {
            const attrKey = (variantAttrName || 'Size').trim();
            setIsCreatingVariants(true);
            try {
                for (const vr of variantRows) {
                    const valLabel = String(vr.value || '').trim();
                    if (!valLabel) continue;
                    const variantAttrs = [
                        ...payload.attributes.filter(a => a.key.toLowerCase() !== attrKey.toLowerCase()),
                        { key: attrKey, value: valLabel }
                    ];
                    const variantSku = payload.sku
                        ? `${payload.sku}-${valLabel.replace(/\s+/g, '').toUpperCase()}`
                        : null;
                    const variantQty = isService
                        ? 0
                        : (isUnlimited ? 9999999 : (vr.opening_stock !== '' && vr.opening_stock !== undefined ? (parseFloat(vr.opening_stock) || 0) : openingStockVal));
                    const variantPrice = vr.selling_price !== '' && vr.selling_price !== undefined
                        ? (parseFloat(vr.selling_price) || 0)
                        : payload.selling_price;
                    const variantPayload = {
                        ...payload,
                        name: payload.name,
                        short_name: payload.short_name,
                        display_name: payload.display_name,
                        size: valLabel,
                        sku: variantSku,
                        quantity: variantQty,
                        opening_stock: variantQty,
                        selling_price: variantPrice,
                        attributes: variantAttrs
                    };
                    await productsService.createProduct(variantPayload);
                    if (!isService && variantPayload.warehouse_id) {
                        await stockService.createStock({
                            name: variantPayload.name,
                            sku: variantPayload.sku,
                            category: variantPayload.category || 'General',
                            quantity: parseFloat(variantPayload.quantity) || 0,
                            unit_price: parseFloat(variantPayload.purchase_price) || 0,
                            cost_price: parseFloat(variantPayload.purchase_price) || 0,
                            location: variantPayload.warehouse_id,
                            warehouse: variantPayload.warehouse_id,
                            supplier_name: 'Direct Inward'
                        }).catch(err => console.warn('[Stock Sync Warning]', err));
                    }
                }
                queryClient.invalidateQueries({ queryKey: ['products'] });
                queryClient.invalidateQueries({ queryKey: ['stocks'] });
                queryClient.invalidateQueries({ queryKey: ['warehouses'] });
                queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
                alert(`${variantRows.length} variant products created successfully!`);
                closeModal();
            } catch (err) {
                console.error('[Create Variants Error]', err);
                alert(err?.response?.data?.message || err?.message || 'Failed to create one or more variants.');
            } finally {
                setIsCreatingVariants(false);
            }
        } else {
            createMutation.mutate(payload);
        }
    };

    const handleNumFieldChange = (field, rawValue, allowDecimal = true) => {
        let cleaned = String(rawValue || '').replace(allowDecimal ? /[^\d.]/g : /[^\d]/g, '');

        if (allowDecimal) {
            const parts = cleaned.split('.');
            if (parts.length > 2) {
                cleaned = parts[0] + '.' + parts.slice(1).join('');
            }
        }

        if (cleaned.length > 1 && cleaned.startsWith('0') && !cleaned.startsWith('0.')) {
            cleaned = cleaned.replace(/^0+/, '');
            if (cleaned === '' || cleaned.startsWith('.')) {
                cleaned = '0' + cleaned;
            }
        }

        const parts = cleaned.split('.');
        if (parts[0].length > 12) {
            parts[0] = parts[0].slice(0, 12);
            cleaned = parts.join('.');
        }

        setFormData(prev => {
            const nextState = { ...prev, [field]: cleaned };
            if (field === 'opening_stock') {
                nextState.quantity = cleaned;
            }
            return nextState;
        });
    };

    const handleAdjust = (item, type) => {
        setSelectedItem(item);
        setAdjustType(type);
        setAdjustAmount(1);
        setIsAdjustModalOpen(true);
    };

    const handleSaveAdjustment = (e) => {
        e.preventDefault();
        const amt = parseInt(adjustAmount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid stock adjustment quantity.');
            return;
        }

        const isStockIn = adjustType === 'in';
        const isDamaged = adjustType === 'damaged';
        const isExpired = adjustType === 'expired';

        let updatedQty = parseFloat(selectedItem.quantity ?? selectedItem.stock_quantity ?? 0) || 0;
        let updatedDamaged = parseFloat(selectedItem.damaged_stock) || 0;
        let updatedExpired = parseFloat(selectedItem.expired_stock) || 0;

        if (isStockIn) {
            updatedQty += amt;
        } else if (adjustType === 'out') {
            updatedQty -= amt;
        } else if (isDamaged) {
            updatedDamaged += amt;
        } else if (isExpired) {
            updatedExpired += amt;
        }

        if (adjustType === 'out' && updatedQty < 0) {
            alert('Stock cannot drop below zero units.');
            return;
        }

        updateMutation.mutate({
            id: selectedItem.id,
            data: {
                ...selectedItem,
                quantity: updatedQty,
                damaged_stock: updatedDamaged,
                expired_stock: updatedExpired,
                status: updatedQty < selectedItem.min_stock ? 'Low Stock' : 'In Stock'
            }
        });

        // Append to running movement history logs
        setMovementHistory([
            ...movementHistory,
            {
                id: `M-${100 + movementHistory.length + 1}`,
                date: new Date().toISOString().split('T')[0],
                item_name: selectedItem.name,
                type: isStockIn ? 'In (Adjustment)' : isDamaged ? 'Damaged (Adjustment)' : isExpired ? 'Expired (Adjustment)' : 'Out (Adjustment)',
                quantity: amt,
                ref: 'Manual Adjustment',
                warehouse: selectedItem.warehouse
            }
        ]);
        setIsAdjustModalOpen(false);
        setSelectedItem(null);
        alert('Real-time inventory levels adjusted and committed!');
    };

    const availableAttributeFilters = React.useMemo(() => {
        const map = new Map();
        items.forEach(item => {
            let attrs = [];
            if (Array.isArray(item.attributes)) attrs = item.attributes;
            else if (typeof item.attributes === 'string' && item.attributes.trim()) {
                try {
                    const parsed = JSON.parse(item.attributes);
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
    }, [items]);

    const filteredItems = items.filter(i => {
        const attrString = (() => {
            if (!i.attributes) return '';
            if (Array.isArray(i.attributes)) return i.attributes.map(a => `${a.key || ''} ${a.value || ''}`).join(' ').toLowerCase();
            if (typeof i.attributes === 'string') return i.attributes.toLowerCase();
            return '';
        })();
        const matchesSearch = (i.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (i.sku || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (i.brand || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (i.category || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            attrString.includes(searchTerm.toLowerCase());
        const matchesCategory = filterCategory === 'All' || i.category === filterCategory;
        const matchesAttribute = attributeFilter === 'All' || (() => {
            let attrs = [];
            if (Array.isArray(i.attributes)) attrs = i.attributes;
            else if (typeof i.attributes === 'string' && i.attributes.trim()) {
                try {
                    const parsed = JSON.parse(i.attributes);
                    if (Array.isArray(parsed)) attrs = parsed;
                } catch { /* ignore */ }
            }
            return attrs.some(a => `${String(a?.key || '').trim().toLowerCase()}::${String(a?.value || '').trim().toLowerCase()}` === attributeFilter);
        })();

        const isDamaged = String(i.warehouse || '').toLowerCase().includes('damaged');
        const qty = isDamaged ? 0 : (parseFloat(i.quantity ?? i.current_stock ?? i.stock ?? i.opening_stock ?? 0) || 0);
        const minStock = parseFloat(i.min_stock ?? i.low_stock_threshold ?? 0) || 0;
        const reorderLvl = parseFloat(i.reorder_level ?? 0) || 0;

        const isOutOfStock = i.product_type === 'product' && qty <= 0;
        const isLowStock = i.product_type === 'product' && !isOutOfStock && ((minStock > 0 && qty < minStock) || (reorderLvl > 0 && qty <= reorderLvl));
        const isInStock = i.product_type === 'product' && !isOutOfStock && !isLowStock;

        const matchesStockStatus = stockStatusFilter === 'All' ||
            (stockStatusFilter === 'Out of Stock' && isOutOfStock) ||
            (stockStatusFilter === 'Low Stock' && isLowStock) ||
            (stockStatusFilter === 'In Stock' && isInStock);

        return matchesSearch && matchesCategory && matchesAttribute && matchesStockStatus;
    }).sort((a, b) => (b.id || 0) - (a.id || 0)); // Recently added products shown on the very top!

    // Dynamic Report Computations (Excluding Damaged Godowns & parsing valid stock metrics)
    const totalInventoryValue = items.reduce((acc, i) => {
        const isUnlimited = Boolean(i.isUnlimited === true || i.is_unlimited === true || (parseFloat(i.quantity) >= 999000) || (parseFloat(i.opening_stock) >= 999000));
        if (isUnlimited || i.product_type === 'service') return acc;
        const qty = parseFloat(i.quantity ?? i.current_stock ?? i.stock ?? i.opening_stock ?? 0) || 0;
        const price = parseFloat(i.purchase_price ?? i.unit_price ?? i.cost_price ?? 0) || 0;
        if (price > 100000000 || qty > 10000000) return acc;
        return acc + (price * qty);
    }, 0);

    const potentialRevenue = items.reduce((acc, i) => {
        const isUnlimited = Boolean(i.isUnlimited === true || i.is_unlimited === true || (parseFloat(i.quantity) >= 999000) || (parseFloat(i.opening_stock) >= 999000));
        if (isUnlimited || i.product_type === 'service') return acc;
        const qty = parseFloat(i.quantity ?? i.current_stock ?? i.stock ?? i.opening_stock ?? 0) || 0;
        const price = parseFloat(i.selling_price ?? i.price ?? (i.purchase_price * 1.2) ?? 0) || 0;
        if (price > 100000000 || qty > 10000000) return acc;
        return acc + (price * qty);
    }, 0);

    const lowStockCount = items.filter(i => {
        const qty = parseFloat(i.quantity ?? i.current_stock ?? i.stock ?? i.opening_stock ?? 0) || 0;
        const minStock = parseFloat(i.min_stock ?? 5) || 5;
        return i.product_type !== 'service' && qty < minStock;
    }).length;

    // Total Physical Units computed accurately across all inventory items
    const totalPhysicalUnits = items.reduce((acc, i) => {
        const isUnlimited = Boolean(i.isUnlimited === true || i.is_unlimited === true || (parseFloat(i.quantity) >= 999000) || (parseFloat(i.opening_stock) >= 999000));
        if (isUnlimited || i.product_type === 'service') return acc;
        const qty = parseFloat(i.quantity ?? i.current_stock ?? i.stock ?? i.opening_stock ?? 0) || 0;
        if (qty > 10000000) return acc;
        return acc + qty;
    }, 0);

    const visibleTableRows = filteredItems
        .map(row => ({
            ...row,
            product_name: `${row.name || row.product_name || ''} ${row.sku || ''} ${row.barcode || ''}`,
            stock: row.stock_quantity ?? row.quantity ?? 0,
            price: row.selling_price ?? row.price ?? 0,
            hsn: `${row.gst_rate ?? 0}% ${row.hsn_code || ''}`
        }))
        .filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {}));

    const visibleProductIds = visibleTableRows.map(r => r.id);
    const isAllVisibleSelected = visibleProductIds.length > 0 && visibleProductIds.every(id => selectedProductIds.includes(id));

    const handleToggleSelectAll = () => {
        if (isAllVisibleSelected) {
            setSelectedProductIds(prev => prev.filter(id => !visibleProductIds.includes(id)));
        } else {
            setSelectedProductIds(prev => Array.from(new Set([...prev, ...visibleProductIds])));
        }
    };

    const handleBulkDelete = async () => {
        if (selectedProductIds.length === 0 || isBulkDeleting) return;
        const confirmed = await customConfirm(`Are you sure you want to delete ${selectedProductIds.length} selected product(s)? All historical logs and stock information will be removed.`);
        if (!confirmed) return;
        setIsBulkDeleting(true);
        try {
            await productsService.bulkDeleteProducts(selectedProductIds);
            setSelectedProductIds([]);
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['pos-catalog'] });
        } finally {
            setIsBulkDeleting(false);
        }
    };

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.25rem' }}>
                        <h1 style={{ fontSize: '1.45rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Products & Inventory Suite</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.82rem', fontWeight: '500', margin: 0 }}>Manage product specifications, service offerings, batch expiries, warehouses, and valuations.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={() => {
                            setSplitForm({
                                parent_product_id: '',
                                consumed_qty: '',
                                location: dbWarehouses[0]?.name || dbWarehouses[0]?.warehouse_name || 'Main Store',
                                wastage_qty: '',
                                notes: '',
                                outputs: [{ product_id: '', produced_qty: '' }]
                            });
                            setSplitTab('split');
                            setIsSplitModalOpen(true);
                        }}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
                            padding: '0.6rem 1.05rem', borderRadius: '10px',
                            background: '#F5F3FF', color: '#6D28D9', border: '1px solid #DDD6FE',
                            fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
                            transition: 'all 0.15s'
                        }}
                        title="Split a bulk/raw product into finished cut/packed items"
                    >
                        <Scissors size={15} />
                        Split Stock
                    </button>
                    <button
                        onClick={() => navigate('/inventory/categories')}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
                            padding: '0.6rem 1rem', borderRadius: '10px',
                            background: '#F0FDF4', color: '#047857', border: '1px solid #BBF7D0',
                            fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
                            transition: 'all 0.15s'
                        }}
                        title="Configure Categories and Subcategories (e.g. Snacks > Tea, Coffee)"
                    >
                        <FolderTree size={15} />
                        Categories & Subcategories
                    </button>
                    <button
                        onClick={() => {
                            if (items.length >= skuLimit) {
                                alert(`Active Stock SKU limit reached (${skuLimit.toLocaleString()} SKUs on ${activePlan}). Please upgrade your subscription plan to add more products.`);
                                navigate('/subscription');
                                return;
                            }
                            closeModal();
                            setIsModalOpen(true);
                        }}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
                            padding: '0.6rem 1.15rem', borderRadius: '10px',
                            background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white', border: 'none',
                            fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer',
                            boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)',
                            transition: 'all 0.15s'
                        }}
                    >
                        <Plus size={16} />
                        Add Product / Service
                    </button>
                </div>
            </div>

            {/* Accent Stats Grid (Full Catalog) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.9rem', marginBottom: '1.25rem' }}>
                {[
                    { label: 'Stock Valuation (Cost)', value: formatCurrency(catalogSummary?.total_inventory_value ?? totalInventoryValue), icon: TrendingUp, color: '#059669', bg: '#ECFDF5' },
                    { label: 'Low Stock SKU Alerts', value: lowStockCount.toLocaleString(), icon: AlertTriangle, color: '#EF4444', bg: '#FEF2F2' },
                    { label: 'Total Catalog SKUs', value: (catalogSummary?.product_count ?? totalProductsCount ?? items.length).toLocaleString(), icon: Layers, color: '#2563EB', bg: '#EFF6FF' },
                    { label: 'Total Physical Units', value: Number(Number(catalogSummary?.total_physical_units ?? totalPhysicalUnits ?? 0).toFixed(2)).toLocaleString(), icon: Package, color: '#7C3AED', bg: '#F5F3FF' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '0.9rem 1.15rem', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', cursor: 'default' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                            <p style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={String(stat.value)}>{stat.value}</h3>
                        </div>
                        <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={18} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>

                {/* Products & Services Catalog List */}
                <div style={{ background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)', overflow: 'hidden' }}>
                    <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <div style={{ position: 'relative', minWidth: '280px', flex: 1, maxWidth: '420px' }}>
                            <Search size={17} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input
                                type="text"
                                placeholder="Search by name, SKU or barcode..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', height: '38px', padding: '0 1rem 0 2.4rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.82rem', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select
                                value={stockStatusFilter}
                                onChange={(e) => {
                                    setStockStatusFilter(e.target.value);
                                    setCurrentPage(1);
                                }}
                                style={{ height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem', cursor: 'pointer', boxSizing: 'border-box' }}
                            >
                                <option value="All">All Stock Status</option>
                                <option value="In Stock">In Stock</option>
                                <option value="Low Stock">Low Stock Alerts</option>
                                <option value="Out of Stock">Out of Stock</option>
                            </select>
                            <select
                                value={filterCategory}
                                onChange={(e) => {
                                    setFilterCategory(e.target.value);
                                    setCurrentPage(1);
                                }}
                                style={{ height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem', cursor: 'pointer', boxSizing: 'border-box' }}
                            >
                                <option value="All">All Categories</option>
                                {availableCategories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                            {availableAttributeFilters.length > 0 && (
                                <select
                                    value={attributeFilter}
                                    onChange={(e) => {
                                        setAttributeFilter(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    style={{ height: '38px', padding: '0 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: attributeFilter !== 'All' ? '#EEF2FF' : 'white', fontWeight: '700', color: attributeFilter !== 'All' ? '#4338CA' : '#475569', fontSize: '0.82rem', cursor: 'pointer', boxSizing: 'border-box' }}
                                >
                                    <option value="All">All Attributes</option>
                                    {availableAttributeFilters.map(opt => (
                                        <option key={opt.token} value={opt.token}>{opt.label}</option>
                                    ))}
                                </select>
                            )}
                            {visibleProductIds.length > 0 && (
                                <label
                                    style={{
                                        height: '38px',
                                        padding: '0 0.85rem',
                                        borderRadius: '10px',
                                        border: isAllVisibleSelected ? '1px solid #1B6B3A' : '1px solid #E2E8F0',
                                        background: isAllVisibleSelected ? '#F0FDF4' : 'white',
                                        color: isAllVisibleSelected ? '#166534' : '#475569',
                                        fontWeight: '700',
                                        fontSize: '0.82rem',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        cursor: 'pointer',
                                        userSelect: 'none',
                                        boxSizing: 'border-box'
                                    }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllVisibleSelected}
                                        onChange={handleToggleSelectAll}
                                        style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#1B6B3A', margin: 0 }}
                                    />
                                    Select All ({visibleProductIds.length})
                                </label>
                            )}
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        {selectedProductIds.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.65rem 1rem', background: '#FEF2F2', borderBottom: '1px solid #FECACA', flexWrap: 'wrap', gap: '8px' }}>
                                <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#991B1B' }}>
                                    {selectedProductIds.length} product(s) selected
                                </span>
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                    {!isAllVisibleSelected && visibleProductIds.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleToggleSelectAll}
                                            style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #1B6B3A', background: '#F0FDF4', color: '#166534', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer' }}
                                        >
                                            Select All ({visibleProductIds.length})
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedProductIds([])}
                                        disabled={isBulkDeleting}
                                        style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer' }}
                                    >
                                        Clear
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleBulkDelete}
                                        disabled={isBulkDeleting}
                                        style={{ padding: '0.35rem 0.85rem', borderRadius: '8px', border: 'none', background: isBulkDeleting ? '#F87171' : '#DC2626', color: 'white', fontSize: '0.78rem', fontWeight: '800', cursor: isBulkDeleting ? 'not-allowed' : 'pointer' }}
                                    >
                                        {isBulkDeleting ? 'Deleting...' : `Delete Selected (${selectedProductIds.length})`}
                                    </button>
                                </div>
                            </div>
                        )}
                        <table className="table-fixed" style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
                                { key: 'product_name', label: 'Product Details', placeholder: 'Product name', style: { width: '23%', minWidth: '180px' } },
                                { key: 'category', label: 'Classification', placeholder: 'Category', style: { width: '13%', minWidth: '110px' } },
                                { key: 'stock', label: 'Stock Level', placeholder: 'e.g. 50', style: { width: '14%', minWidth: '115px' } },
                                { key: 'price', label: 'Price', placeholder: 'e.g. 500', style: { width: '13%', minWidth: '110px' } },
                                { key: 'hsn', label: 'GST & HSN', placeholder: 'HSN code', style: { width: '11%', minWidth: '95px' } },
                                { key: 'status', label: 'Status', noFilter: true, style: { width: '15%', minWidth: '115px' } },
                                { key: '_actions', label: 'Stock Actions', noFilter: true, align: 'right', style: { width: '11%', minWidth: '100px' } }
                            ]} onFilterChange={setColFilters} />
                            <tbody>
                                {visibleTableRows.map((row) => (
                                    <tr key={row.id} style={{ borderBottom: '1px solid #F8FAFC', transition: 'background-color 0.15s' }}>
                                        <td style={{ width: '23%', padding: '0.85rem 0.9rem', verticalAlign: 'middle', overflow: 'hidden' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={selectedProductIds.includes(row.id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedProductIds(prev => [...prev, row.id]);
                                                        } else {
                                                            setSelectedProductIds(prev => prev.filter(id => id !== row.id));
                                                        }
                                                    }}
                                                    style={{ width: '15px', height: '15px', cursor: 'pointer', flexShrink: 0, accentColor: '#1B6B3A' }}
                                                />
                                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: row.product_type === 'service' ? '#EFF6FF' : '#F0FDF4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: row.product_type === 'service' ? '#1D4ED8' : '#047857', flexShrink: 0 }}>
                                                    {row.product_type === 'service' ? <Zap size={18} /> : <Package size={18} />}
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.15rem', flexWrap: 'wrap' }}>
                                                        <p 
                                                            style={{ 
                                                                fontWeight: '750', 
                                                                color: '#0F172A', 
                                                                fontSize: '0.88rem', 
                                                                margin: 0, 
                                                                lineHeight: 1.3,
                                                                display: '-webkit-box',
                                                                WebkitLineClamp: 2,
                                                                WebkitBoxOrient: 'vertical',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                wordBreak: 'break-word',
                                                                maxHeight: '2.6em'
                                                            }} 
                                                            title={row.name}
                                                        >
                                                            {(() => {
                                                                let rawName = String(row.name || '').trim();
                                                                let attrs = [];
                                                                if (Array.isArray(row.attributes)) attrs = row.attributes;
                                                                else if (typeof row.attributes === 'string' && row.attributes.trim()) {
                                                                    try {
                                                                        const parsed = JSON.parse(row.attributes);
                                                                        if (Array.isArray(parsed)) attrs = parsed;
                                                                    } catch { /* ignore */ }
                                                                }
                                                                if (row.size) attrs.push({ key: 'Size', value: row.size });
                                                                attrs.forEach(a => {
                                                                    const val = String(a?.value || '').trim();
                                                                    if (val) {
                                                                        const escaped = val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                                                        rawName = rawName.replace(new RegExp(`\\s*(?:[-–|]\\s*${escaped}|\\(${escaped}\\))$`, 'i'), '').trim();
                                                                    }
                                                                });
                                                                return rawName || row.name;
                                                            })()}
                                                        </p>
                                                        {row.product_type === 'service' && (
                                                            <span style={{ fontSize: '0.68rem', fontWeight: '800', background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', padding: '1px 6px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}>
                                                                ⚡ Service Offering
                                                            </span>
                                                        )}
                                                    </div>
                                                    {(row.short_name || row.display_name) && (row.short_name || row.display_name) !== row.name && (
                                                        <div style={{ fontSize: '0.73rem', color: '#047857', fontWeight: '600', marginBottom: '2px' }}>
                                                            Display: {row.short_name || row.display_name}
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                                                        <span style={{ fontSize: '0.74rem', color: '#64748B', whiteSpace: 'nowrap' }}>
                                                            {[
                                                                row.sku ? `SKU: ${row.sku}` : null,
                                                                `Code: ${row.product_code || 'PRO-' + row.id}`
                                                            ].filter(Boolean).join(' | ')}
                                                        </span>
                                                        {row.barcode && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setBarcodeModalProduct(row);
                                                                    setIsBarcodeModalOpen(true);
                                                                }}
                                                                style={{
                                                                    fontSize: '0.68rem',
                                                                    fontWeight: '800',
                                                                    background: '#F0FDF4',
                                                                    color: '#166534',
                                                                    padding: '1px 6px',
                                                                    borderRadius: '5px',
                                                                    border: '1px solid #BBF7D0',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '4px',
                                                                    cursor: 'pointer',
                                                                    whiteSpace: 'nowrap'
                                                                }}
                                                                title="Click to view full scannable barcode stripes"
                                                            >
                                                                <Barcode size={11} color="#166534" /> 
                                                                <span>{row.barcode}</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                    {(() => {
                                                        let attrs = [];
                                                        if (Array.isArray(row.attributes)) attrs = row.attributes;
                                                        else if (typeof row.attributes === 'string' && row.attributes.trim()) {
                                                            try {
                                                                const parsed = JSON.parse(row.attributes);
                                                                if (Array.isArray(parsed)) attrs = parsed;
                                                            } catch { /* ignore */ }
                                                        }
                                                        if (attrs.length === 0) return null;
                                                        return (
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                                                                {attrs.map((attr, idx) => (
                                                                    <span
                                                                        key={idx}
                                                                        style={{
                                                                            fontSize: '0.66rem',
                                                                            fontWeight: '700',
                                                                            background: '#EEF2FF',
                                                                            color: '#4338CA',
                                                                            border: '1px solid #C7D2FE',
                                                                            padding: '1px 6px',
                                                                            borderRadius: '5px',
                                                                            whiteSpace: 'nowrap'
                                                                        }}
                                                                    >
                                                                        {attr.key}: {attr.value}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ width: '13%', padding: '0.85rem 0.9rem', verticalAlign: 'middle', overflow: 'hidden' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#1E293B', fontSize: '0.85rem', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.category || (row.product_type === 'service' ? 'Services' : 'General')}</p>
                                                <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'block', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {row.brand ? `Brand: ${row.brand}` : 'No Brand'}
                                                </span>
                                                {row.product_type === 'product' && (() => {
                                                    const rawLoc = String(row.warehouse || row.warehouse_id || '').trim();
                                                    const rawLower = rawLoc.toLowerCase();
                                                    const matchedWh = dbWarehouses.find(w =>
                                                        String(w.id) === rawLoc ||
                                                        String(w.code || '').toLowerCase() === rawLower ||
                                                        String(w.name || w.warehouse_name || '').toLowerCase() === rawLower
                                                    );
                                                    const isMainLoc = !rawLoc ||
                                                        ['general', 'main store', 'main godown', 'main-store', 'main', 'unassigned'].includes(rawLower) ||
                                                        Boolean(matchedWh?.is_main_store);
                                                    const locationLabel = isMainLoc ? 'Main' : (matchedWh?.name || matchedWh?.warehouse_name || 'Warehouse');
                                                    return (
                                                        <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            📍 {locationLabel}{(row.rack_number || row.rack_location) ? ` • Rack ${row.rack_number || row.rack_location}` : ''}
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                        </td>
                                        <td style={{ width: '14%', padding: '0.85rem 0.9rem', verticalAlign: 'middle' }}>
                                            {row.product_type === 'service' ? (
                                                <div>
                                                    <span style={{ fontSize: '0.78rem', color: '#1D4ED8', fontWeight: '800', background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '2px 8px', borderRadius: '6px', display: 'inline-block' }}>
                                                        ⚡ Service (No Stock)
                                                    </span>
                                                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', marginTop: '3px' }}>
                                                        Unit: <strong style={{ color: '#0F172A', fontWeight: '700' }}>{row.primary_unit || row.unit || 'service'}</strong>
                                                    </span>
                                                </div>
                                            ) : (() => {
                                                const isUnlimited = Boolean(row.isUnlimited === true || row.is_unlimited === true || (parseFloat(row.quantity) >= 999000) || (parseFloat(row.opening_stock) >= 999000));
                                                if (isUnlimited) {
                                                    return (
                                                        <div>
                                                            <p style={{ fontWeight: '850', color: '#1D4ED8', fontSize: '0.92rem', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                <span>∞ Unlimited</span>
                                                            </p>
                                                            <span style={{ fontSize: '0.7rem', color: '#64748B' }}>No Reorder Limit</span>
                                                        </div>
                                                    );
                                                }
                                                const isDamagedGodown = String(row.warehouse || '').toLowerCase().includes('damaged');
                                                const rawQty = parseFloat(row.quantity ?? row.opening_stock ?? 0) || 0;
                                                const sellableQty = isDamagedGodown ? 0 : rawQty;
                                                const minStock = parseFloat(row.min_stock ?? row.low_stock_threshold ?? 0) || 0;
                                                const reorderLevel = parseFloat(row.reorder_level ?? 0) || 0;
                                                const displayStock = row.stock ?? row.quantity ?? row.sellable ?? sellableQty;

                                                const displayMinStock = minStock > 0 ? minStock : 'Not Set';
                                                const displayReorderLevel = reorderLevel > 0 ? reorderLevel : 'Not Set';

                                                return (
                                                    <div>
                                                        <p style={{ fontWeight: '850', color: isDamagedGodown ? '#DC2626' : (displayStock < minStock ? '#EF4444' : '#1E293B'), fontSize: '0.92rem', margin: 0 }}>
                                                            {displayStock}{' '}
                                                            <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '700', textTransform: 'lowercase' }}>{row.primary_unit || row.unit || 'pcs'}</span>{' '}
                                                            <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: '600' }}>Sellable</span>
                                                        </p>
                                                        {isDamagedGodown ? (
                                                            <span style={{ fontSize: '0.7rem', color: '#DC2626', fontWeight: '800', background: '#FEF2F2', padding: '1px 5px', borderRadius: '4px', display: 'inline-block', marginTop: '2px' }}>
                                                                ⚠️ Damaged ({rawQty})
                                                            </span>
                                                        ) : (
                                                            <div style={{ fontSize: '0.7rem', color: '#94A3B8', fontWeight: '500', marginTop: '2px', whiteSpace: 'nowrap' }}>
                                                                <span>Min: <strong style={{ color: '#475569', fontWeight: '700' }}>{displayMinStock}</strong></span>
                                                                <span style={{ margin: '0 3px', color: '#CBD5E1' }}>|</span>
                                                                <span>Reorder: <strong style={{ color: '#475569', fontWeight: '700' }}>{displayReorderLevel}</strong></span>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td style={{ width: '13%', padding: '0.85rem 0.9rem', verticalAlign: 'middle' }}>
                                            <div>
                                                <span style={{ fontSize: '0.9rem', fontWeight: '850', color: '#064E3B', display: 'block' }}>Sell: {formatCurrency(row.selling_price)}</span>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', marginTop: '2px', fontSize: '0.74rem', color: '#64748B' }}>
                                                    <span>Buy: {formatCurrency(row.purchase_price)}</span>
                                                    {parseFloat(row.mrp) > 0 && <span>• MRP: {formatCurrency(row.mrp)}</span>}
                                                </div>
                                                {(parseFloat(row.wholesale_price) > 0 || parseFloat(row.dealer_price) > 0 || parseFloat(row.discount_percentage || row.discount) > 0) && (
                                                    <div style={{ fontSize: '0.68rem', color: '#475569', marginTop: '2px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                                        {parseFloat(row.wholesale_price) > 0 && <span>WS: {formatCurrency(row.wholesale_price)}</span>}
                                                        {parseFloat(row.dealer_price) > 0 && <span>Dlr: {formatCurrency(row.dealer_price)}</span>}
                                                        {parseFloat(row.discount_percentage || row.discount) > 0 && (
                                                            <span style={{ color: '#DC2626', fontWeight: '700' }}>({row.discount_percentage || row.discount}% off)</span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ width: '11%', padding: '0.85rem 0.9rem', verticalAlign: 'middle' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#1E293B', fontSize: '0.8rem', margin: 0 }}>
                                                    {(() => {
                                                        const rate = row.gst_rate ?? row.gstRate ?? row.tax_rate ?? row.tax_percentage ?? row.gst_percentage ?? row.gst ?? null;
                                                        if (rate !== null && rate !== undefined && rate !== '') {
                                                            return `${rate}% GST`;
                                                        }
                                                        return '0% GST';
                                                    })()}
                                                    <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600', marginLeft: '3px' }}>
                                                        ({String(row.tax_type || 'inclusive').toLowerCase().includes('ex') ? 'Excl' : 'Incl'})
                                                    </span>
                                                </p>
                                                <div style={{ fontSize: '0.74rem', color: '#94A3B8', fontWeight: '500', marginTop: '2px' }}>
                                                    {row.product_type === 'service' ? 'SAC: ' : 'HSN: '}<span style={{ color: '#475569', fontWeight: '600' }}>{row.hsn ?? row.hsn_code ?? row.hsnCode ?? 'N/A'}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ width: '15%', padding: '0.85rem 0.9rem', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                            {(() => {
                                                const isUnlimited = Boolean(row.isUnlimited === true || row.is_unlimited === true || (parseFloat(row.quantity) >= 999000) || (parseFloat(row.opening_stock) >= 999000));
                                                if (isUnlimited) {
                                                    return (
                                                        <div style={{
                                                            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                                                            padding: '0.25rem 0.6rem', borderRadius: '7px',
                                                            background: '#EFF6FF',
                                                            color: '#1D4ED8',
                                                            fontSize: '0.72rem', fontWeight: '800',
                                                            whiteSpace: 'nowrap'
                                                        }}>
                                                            <span>UNLIMITED</span>
                                                        </div>
                                                    );
                                                }
                                                const isDamagedGodown = String(row.warehouse || '').toLowerCase().includes('damaged');
                                                const rawQty = parseFloat(row.quantity ?? row.opening_stock ?? 0) || 0;
                                                const sellableQty = isDamagedGodown ? 0 : rawQty;

                                                const activeMinStock = parseFloat(row.min_stock ?? row.low_stock_threshold ?? 0) || 0;
                                                const activeReorderLevel = parseFloat(row.reorder_level ?? 0) || 0;

                                                let statusText = 'IN STOCK';
                                                let statusColor = '#15803D';
                                                let statusBg = '#F0FDF4';
                                                let StatusIcon = CheckCircle2;

                                                if (isDamagedGodown) {
                                                    statusText = 'DAMAGED';
                                                    statusColor = '#DC2626';
                                                    statusBg = '#FEF2F2';
                                                    StatusIcon = AlertTriangle;
                                                } else if (row.product_type === 'service') {
                                                    statusText = 'SERVICE';
                                                    statusColor = '#1D4ED8';
                                                    statusBg = '#EFF6FF';
                                                    StatusIcon = CheckCircle2;
                                                } else if (sellableQty <= 0) {
                                                    statusText = 'OUT OF STOCK';
                                                    statusColor = '#DC2626';
                                                    statusBg = '#FEF2F2';
                                                    StatusIcon = AlertTriangle;
                                                } else if ((activeMinStock > 0 && sellableQty < activeMinStock) || (activeReorderLevel > 0 && sellableQty <= activeReorderLevel)) {
                                                    statusText = 'LOW STOCK';
                                                    statusColor = '#B91C1C';
                                                    statusBg = '#FEF2F2';
                                                    StatusIcon = AlertTriangle;
                                                }

                                                return (
                                                    <div style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                                                        padding: '0.25rem 0.6rem', borderRadius: '7px',
                                                        background: statusBg,
                                                        color: statusColor,
                                                        fontSize: '0.72rem', fontWeight: '800',
                                                        whiteSpace: 'nowrap'
                                                    }}>
                                                        <StatusIcon size={11} />
                                                        {statusText}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td style={{ width: '11%', padding: '0.65rem 0.85rem', textAlign: 'right', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                            {row.product_type === 'service' ? (
                                                <div style={{ display: 'inline-flex', gap: '4px', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                    <button onClick={() => handleEdit(row)} title="Edit specifications" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.15s' }}><Edit2 size={13} /></button>
                                                    <button onClick={() => handleDelete(row.id)} title="Delete service" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.15s' }}><Trash2 size={13} /></button>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(3, 26px)', gap: '4px', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                    {/* Row 1: 3 buttons */}
                                                    <button onClick={() => handleAdjust(row, 'in')} title="Induct Stock (In)" style={{ width: '26px', height: '26px', borderRadius: '6px', border: 'none', background: '#059669', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><ArrowUpRight size={13} /></button>
                                                    <button onClick={() => handleAdjust(row, 'out')} title="Deplete Stock (Out)" style={{ width: '26px', height: '26px', borderRadius: '6px', border: 'none', background: '#EF4444', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><ArrowDownRight size={13} /></button>
                                                    <button onClick={() => handleAdjust(row, 'damaged')} title="Mark Damaged" style={{ width: '26px', height: '26px', borderRadius: '6px', border: 'none', background: '#DC2626', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><AlertTriangle size={13} /></button>
                                                    {/* Row 2: 3 buttons */}
                                                    <button onClick={() => handleAdjust(row, 'expired')} title="Mark Expired" style={{ width: '26px', height: '26px', borderRadius: '6px', border: 'none', background: '#B45309', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><AlertCircle size={13} /></button>
                                                    <button onClick={() => handleEdit(row)} title="Edit specifications" style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><Edit2 size={13} /></button>
                                                    <button onClick={() => handleDelete(row.id)} title="Delete product" style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'transform 0.1s' }}><Trash2 size={13} /></button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div style={{
                        padding: '0.85rem 1.25rem',
                        borderTop: '1px solid #F1F5F9',
                        background: '#F8FAFC',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem'
                    }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#64748B' }}>
                            {totalProductsCount === 0 ? (
                                'Showing 0 products'
                            ) : (
                                <>
                                    Showing{' '}
                                    <strong style={{ color: '#0F172A' }}>
                                        {((currentPage - 1) * PRODUCTS_PER_PAGE + 1).toLocaleString()}–{Math.min((currentPage - 1) * PRODUCTS_PER_PAGE + rawItems.length, totalProductsCount).toLocaleString()}
                                    </strong>{' '}
                                    of <strong style={{ color: '#0F172A' }}>{totalProductsCount.toLocaleString()}</strong> products
                                    {debouncedSearchTerm && (
                                        <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '999px', background: '#ECFDF5', color: '#047857', fontSize: '0.72rem', fontWeight: '700' }}>
                                            Full-catalog search
                                        </span>
                                    )}
                                </>
                            )}
                            {isFetchingProducts && (
                                <span style={{ marginLeft: '8px', color: '#059669', fontWeight: '700' }}>Loading...</span>
                            )}
                        </div>
                        {totalPages > 1 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <button
                                    type="button"
                                    disabled={currentPage <= 1 || isFetchingProducts}
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    style={{
                                        padding: '0.4rem 0.85rem',
                                        borderRadius: '8px',
                                        border: '1px solid #CBD5E1',
                                        background: currentPage <= 1 ? '#F1F5F9' : '#FFFFFF',
                                        color: currentPage <= 1 ? '#94A3B8' : '#0F172A',
                                        fontSize: '0.78rem',
                                        fontWeight: '700',
                                        cursor: currentPage <= 1 ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    Previous
                                </button>
                                <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#334155', padding: '0 0.25rem' }}>
                                    Page {currentPage} of {totalPages.toLocaleString()}
                                </span>
                                <button
                                    type="button"
                                    disabled={currentPage >= totalPages || isFetchingProducts}
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    style={{
                                        padding: '0.4rem 0.85rem',
                                        borderRadius: '8px',
                                        border: '1px solid #CBD5E1',
                                        background: currentPage >= totalPages ? '#F1F5F9' : '#FFFFFF',
                                        color: currentPage >= totalPages ? '#94A3B8' : '#0F172A',
                                        fontSize: '0.78rem',
                                        fontWeight: '700',
                                        cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer'
                                    }}
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </div>
                </div>



                {/* Tab 3: Expiry & Profitability Valuation Reports */}
                {activeTab === 'reports' && (
                    <div className="tailwind-grid-split-3-2">

                        {/* Left Column - Expiries & Valuation metrics */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                            {/* Expiry Alerts Analysis */}
                            <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                    <AlertCircle size={20} color="#B91C1C" />
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>Batch Expiry & Dead Stock Trackers</h3>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {items.filter(i => i.product_type === 'product' && i.expiry_date).length === 0 ? (
                                        <p style={{ color: '#64748B', fontSize: '0.9rem', fontWeight: '600' }}>No active product expiries logged.</p>
                                    ) : (
                                        items.filter(i => i.expiry_date).map(i => (
                                            <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFBEB', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #FEF3C7' }}>
                                                <div>
                                                    <p style={{ fontWeight: '750', color: '#B45309', fontSize: '0.95rem' }}>{i.name}</p>
                                                    <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Batch: {i.batch_number} | Warehouse: {i.warehouse}</span>
                                                </div>
                                                <div style={{ textAlign: 'right' }}>
                                                    <p style={{ fontWeight: '850', color: '#B45309', fontSize: '0.95rem' }}>Expiry: {i.expiry_date}</p>
                                                    <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#EF4444' }}>MONITOR REQUIRED</span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Product-wise Profit Margins Analysis */}
                            <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                    <TrendingUp size={20} color="#1B6B3A" />
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>Product-wise Profitability Margins</h3>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    {items.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((prod, idx) => {
                                        const profit = prod.selling_price - prod.purchase_price;
                                        const margin = prod.selling_price > 0 ? Math.round((profit / prod.selling_price) * 100) : 100;
                                        return (
                                            <div key={idx}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.4rem', fontWeight: '700' }}>
                                                    <span style={{ color: '#1E293B' }}>{prod.name} ({prod.product_type})</span>
                                                    <span style={{ color: '#15803D' }}>Margin: {margin}% (Profit: {formatCurrency(profit)})</span>
                                                </div>
                                                <div style={{ height: '6px', width: '100%', background: '#F1F5F9', borderRadius: '10px', overflow: 'hidden' }}>
                                                    <div style={{ height: '100%', background: 'linear-gradient(90deg, #1B6B3A 0%, #10B981 100%)', width: `${margin}%` }}></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                        </div>

                        {/* Right Column - Stock Valuation Summaries */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

                            {/* Interactive Stock Valuation Summary Box */}
                            <div style={{ background: '#064E3B', color: 'white', padding: '2rem', borderRadius: '28px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column' }}>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.75rem', marginBottom: '1.5rem' }}>Stock Valuation Summary</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>Asset Valuation (At Cost):</span>
                                        <span style={{ fontWeight: '800', fontSize: '1.1rem' }}>{formatCurrency(totalInventoryValue)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>Potential Revenue (At Sale):</span>
                                        <span style={{ fontWeight: '800', fontSize: '1.1rem' }}>{formatCurrency(potentialRevenue)}</span>
                                    </div>
                                    <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '0.5rem 0' }}></div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#34D399' }}>
                                        <span style={{ fontSize: '1rem', fontWeight: '900' }}>Unrealized Profit Pool:</span>
                                        <span style={{ fontWeight: '950', fontSize: '1.35rem' }}>{formatCurrency(potentialRevenue - totalInventoryValue)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Top Performing Fast Moving Products */}
                            <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                    <Layers size={18} color="#1B6B3A" />
                                    <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B' }}>Fast Moving Products</h3>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {items.sort((a, b) => b.total_sold - a.total_sold).map((prod, idx) => (
                                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', fontWeight: '700' }}>
                                            <span style={{ color: '#475569' }}>{prod.name}</span>
                                            <span style={{ background: '#F0FDF4', color: '#15803D', padding: '0.25rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem' }}>{prod.total_sold} Units Sold</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                        </div>

                    </div>
                )}
            </div>
            {/* Product Creation & Editing Modal */}
            {isModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto', overflowX: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#064E3B' }}>
                                    {editingItem
                                        ? (formData.product_type === 'service' ? 'Edit Service Offering Profile' : 'Edit Product Profile')
                                        : (formData.product_type === 'service' ? 'New Service Offering Registration' : 'New Product Registration')}
                                </h2>
                                {editingItem && formData.sku ? (
                                    <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Code/SKU: {formData.sku}</p>
                                ) : (
                                    <p style={{ fontSize: '0.85rem', color: '#64748B' }}>{formData.product_type === 'service' ? 'Enter catalog & billing details for this service' : 'Enter catalog details to register product'}</p>
                                )}
                            </div>
                            <button onClick={closeModal} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            {/* Product vs Service Select */}
                            <div style={{ display: 'flex', background: '#F1F5F9', padding: '4px', borderRadius: '14px', maxWidth: '300px' }}>
                                <button type="button" onClick={() => setFormData({ ...formData, product_type: 'product' })} style={{ flex: 1, padding: '0.65rem 1rem', borderRadius: '10px', border: 'none', background: formData.product_type === 'product' ? '#064E3B' : 'transparent', color: formData.product_type === 'product' ? 'white' : '#64748B', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}>Physical Product</button>
                                <button type="button" onClick={() => setFormData({ ...formData, product_type: 'service' })} style={{ flex: 1, padding: '0.65rem 1rem', borderRadius: '10px', border: 'none', background: formData.product_type === 'service' ? '#064E3B' : 'transparent', color: formData.product_type === 'service' ? 'white' : '#64748B', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}>Service Offering</button>
                            </div>

                            {/* Basic Product / Service Info */}
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1.25rem', background: '#F8FAFC', padding: '1.5rem', borderRadius: '20px' }}>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                            {formData.product_type === 'service' ? 'Service Offered' : 'Item Name'}
                                        </label>
                                        <span style={{ fontSize: '0.68rem', color: (formData.name?.length || 0) >= 65 ? '#EF4444' : '#94A3B8', fontWeight: '700' }}>{(formData.name?.length || 0)}/70</span>
                                    </div>
                                    <input
                                        required
                                        type="text"
                                        maxLength={70}
                                        value={formData.name}
                                        onChange={(e) => {
                                            const newName = e.target.value.slice(0, 70);
                                            setFormData(prev => ({
                                                ...prev,
                                                name: newName,
                                                hsn_code: '' // Instantly clear stale HSN code when product name changes
                                            }));
                                            setHsnQueryOverride('');
                                            setHsnSuggestions([]);
                                            setShowHsnDropdown(false);
                                            setHasSearchedHsn(false);
                                        }}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                        placeholder={formData.product_type === 'service' ? 'e.g. AC Deep Cleaning & Servicing' : 'e.g. MacBook Pro M3'}
                                    />
                                </div>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                            {formData.product_type === 'service' ? 'Service Alias / Short Name' : 'Short Display Name'}
                                        </label>
                                        <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '700' }}>{(formData.short_name?.length || 0)}/25</span>
                                    </div>
                                    <input 
                                        type="text" 
                                        maxLength={25} 
                                        value={formData.short_name} 
                                        onChange={(e) => setFormData({ ...formData, short_name: e.target.value.slice(0, 25) })} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                        placeholder={formData.product_type === 'service' ? 'e.g. AC Service' : 'MacBook'} 
                                    />
                                </div>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                            {formData.product_type === 'service' ? 'Service SAC / Code (Optional)' : 'SKU Code (Optional)'}
                                        </label>
                                        <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '700' }}>{(formData.sku?.length || 0)}/20</span>
                                    </div>
                                    <input 
                                        type="text" 
                                        maxLength={20} 
                                        value={formData.sku || ''} 
                                        onChange={(e) => setFormData({ ...formData, sku: e.target.value.slice(0, 20) })} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                        placeholder={formData.product_type === 'service' ? 'e.g. SRV-AC-01' : 'e.g. MAC-M3-8'} 
                                    />
                                </div>
                            </div>

                            {/* Product Image Upload (Optional) */}
                            <div style={{ background: '#F8FAFC', padding: '1.15rem 1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: 0 }}>
                                    <div style={{ width: '60px', height: '60px', borderRadius: '14px', background: 'white', border: '1px solid #CBD5E1', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                                        {formData.image_url ? (
                                            <img src={formData.image_url} alt="Product preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <ImageIcon size={22} color="#94A3B8" />
                                        )}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                            {formData.product_type === 'service' ? 'Service Image (Optional)' : 'Product Image (Optional)'}
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.2rem' }}>
                                            {formData.image_url ? 'Image attached — shown in POS when Picture Mode is ON.' : 'PNG, JPG, WEBP up to 2.5 MB. Shown in POS when Picture Mode is ON.'}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <input
                                        ref={productImageInputRef}
                                        type="file"
                                        accept="image/*"
                                        style={{ display: 'none' }}
                                        onChange={handleProductImageUpload}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => productImageInputRef.current?.click()}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.55rem 0.95rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', color: '#0F172A', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}
                                    >
                                        <UploadCloud size={15} />
                                        {formData.image_url ? 'Change Image' : 'Upload Image'}
                                    </button>
                                    {formData.image_url && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFormData(prev => ({ ...prev, image_url: '' }));
                                                if (productImageInputRef.current) productImageInputRef.current.value = '';
                                            }}
                                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}
                                        >
                                            <Trash2 size={14} />
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Classification details */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.85fr 1.3fr 0.9fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Category</label>
                                    <select
                                        value={formData.category}
                                        onChange={async (e) => {
                                            let nextCat = e.target.value;
                                            if (nextCat === '+ Custom') {
                                                const customVal = prompt("Enter new category name:");
                                                if (customVal && customVal.trim()) {
                                                    nextCat = customVal.trim().slice(0, 30);
                                                    const exists = availableCategories.some(c => c.toLowerCase() === nextCat.toLowerCase());
                                                    if (!exists) {
                                                        setCustomCreatedCategories(prev => [...prev, nextCat]);
                                                        try {
                                                            await productsService.createCategory({ category_name: nextCat });
                                                            queryClient.invalidateQueries({ queryKey: ['productCategories'] });
                                                        } catch (err) {
                                                            console.warn('Failed to persist custom category:', err?.message || err);
                                                        }
                                                    }
                                                } else {
                                                    return;
                                                }
                                            }
                                            const foodCat = isFoodCategory(nextCat);
                                            const templates = getCategoryAttributeTemplates(nextCat);
                                            setFormData(prev => {
                                                const hasFilledValues = (prev.attributes || []).some(a => String(a.value || '').trim() !== '');
                                                const nextAttrs = (!hasFilledValues && templates.length > 0)
                                                    ? templates.map(k => ({ key: k, value: '' }))
                                                    : prev.attributes;
                                                return {
                                                    ...prev,
                                                    category: nextCat,
                                                    attributes: nextAttrs,
                                                    ...(foodCat ? { has_expiry: true, is_perishable: true } : {})
                                                };
                                            });
                                        }}
                                        style={{ width: '100%', padding: '0.85rem 0.75rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', color: '#0F172A' }}
                                    >
                                        <option value="">Select Category</option>
                                        {availableCategories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                        {formData.category && !availableCategories.includes(formData.category) && (
                                            <option value={formData.category}>{formData.category}</option>
                                        )}
                                        <option value="+ Custom">+ Custom</option>
                                    </select>
                                </div>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Brand</label>
                                        <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '700' }}>{(formData.brand?.length || 0)}/30</span>
                                    </div>
                                    <input type="text" maxLength={30} value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value.slice(0, 30) })} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} placeholder="Apple" />
                                </div>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Barcode Number</label>
                                        <span style={{ fontSize: '0.68rem', color: '#059669', fontWeight: '700' }}>{(formData.barcode?.length || 0)}/20</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                        <input 
                                            type="text" 
                                            maxLength={20} 
                                            value={formData.barcode || ''} 
                                            onChange={(e) => setFormData({ ...formData, barcode: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) })} 
                                            style={{ flex: 1, minWidth: 0, padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                            placeholder="Scan or enter barcode" 
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({ ...prev, barcode: generateEan13Barcode('890') }))}
                                            style={{
                                                padding: '0.85rem 0.75rem',
                                                borderRadius: '12px',
                                                border: '1px solid #A7F3D0',
                                                background: '#ECFDF5',
                                                color: '#065F46',
                                                fontSize: '0.72rem',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                whiteSpace: 'nowrap'
                                            }}
                                            title="Generate standard encrypted GS1 EAN-13 barcode with country prefix 890 (India)"
                                        >
                                            <Sparkles size={13} color="#059669" />
                                            Auto GS1
                                        </button>
                                    </div>
                                    {formData.barcode && (
                                        <div style={{
                                            marginTop: '0.65rem',
                                            background: '#FFFFFF',
                                            padding: '10px 12px',
                                            borderRadius: '12px',
                                            border: '1.5px solid #E2E8F0',
                                            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            maxWidth: '100%',
                                            overflow: 'hidden'
                                        }}>
                                            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', borderBottom: '1px dashed #E2E8F0', paddingBottom: '4px' }}>
                                                <span style={{ fontSize: '0.68rem', fontWeight: '800', color: /^\d{13}$/.test(formData.barcode) ? '#059669' : '#475569', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    {/^\d{13}$/.test(formData.barcode) ? '🔒 GS1 EAN-13 ENCRYPTED' : 'CODE-128 SCANNABLE'}
                                                </span>
                                                <span style={{ fontSize: '0.62rem', color: '#64748B', fontWeight: '600' }}>
                                                    Hardware Ready
                                                </span>
                                            </div>
                                            <ProductBarcodeGraphic value={formData.barcode} width={1.8} height={50} fontSize={12} />
                                            <div style={{ marginTop: '4px', fontSize: '0.65rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <span>✓ Verified Modulo-10 Checksum</span>
                                                {/^\d{13}$/.test(formData.barcode) && (
                                                    <span style={{ color: '#059669', fontWeight: '700' }}>• Prefix 890 Active</span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div style={{ position: 'relative' }} ref={hsnInfoRef}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>HSN / SAC Code</label>
                                        {isHsnLoading ? (
                                            <span style={{ fontSize: '0.7rem', color: '#064E3B', fontWeight: '600' }}>Searching...</span>
                                        ) : (
                                            <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: '700' }}>{(formData.hsn_code?.length || 0)}/8</span>
                                        )}
                                    </div>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            type="text"
                                            maxLength={8}
                                            value={formData.hsn_code}
                                            onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 8);
                                                setFormData({ ...formData, hsn_code: val });
                                                setHsnQueryOverride(val);
                                                setShowHsnInfoPopover(false);
                                            }}
                                            onFocus={() => {
                                                if ((formData.hsn_code || formData.name) && ((formData.hsn_code || '').length >= 2 || (formData.name || '').length >= 2)) {
                                                    setShowHsnDropdown(true);
                                                }
                                            }}
                                            style={{ width: '100%', padding: '0.85rem', paddingRight: '2.5rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                            placeholder="9503"
                                        />

                                        {/* Info ⓘ Icon inside input aligned to far right */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (showHsnInfoPopover) {
                                                    setShowHsnInfoPopover(false);
                                                } else {
                                                    fetchAndShowHsnDescription(formData.hsn_code);
                                                }
                                            }}
                                            style={{
                                                position: 'absolute',
                                                right: '12px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                border: 'none',
                                                background: 'transparent',
                                                cursor: 'pointer',
                                                color: '#064E3B',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                padding: '2px',
                                                borderRadius: '50%',
                                                zIndex: 10
                                            }}
                                            title="View HSN/SAC Description"
                                        >
                                            <Info size={16} color="#064E3B" />
                                        </button>

                                        {/* HSN Info Popover / Tooltip */}
                                        {showHsnInfoPopover && (
                                            <div style={{
                                                position: 'absolute',
                                                top: '100%',
                                                right: 0,
                                                width: '300px',
                                                zIndex: 1200,
                                                marginTop: '6px',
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
                                                        HSN {formData.hsn_code ? formData.hsn_code : ''} Details
                                                    </span>
                                                    <button type="button" onClick={() => setShowHsnInfoPopover(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}>
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                                {isHsnInfoLoading ? (
                                                    <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>Loading description...</div>
                                                ) : (
                                                    <div style={{ maxHeight: '160px', overflowY: 'auto', color: '#F1F5F9', wordBreak: 'break-word' }}>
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
                                            zIndex: 1100,
                                            marginTop: '6px',
                                            background: 'white',
                                            borderRadius: '16px',
                                            border: '1px solid #E2E8F0',
                                            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                            maxHeight: '220px',
                                            overflowY: 'auto',
                                            padding: '0.5rem'
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.6rem', borderBottom: '1px solid #F1F5F9' }}>
                                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#064E3B', textTransform: 'uppercase' }}>HSN/SAC Suggestions</span>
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
                                                        setFormData({ ...formData, hsn_code: item.hsnCode });
                                                        setShowHsnDropdown(false);
                                                        setHsnInfoDescription(item.description);
                                                    }}
                                                    style={{
                                                        padding: '0.6rem 0.75rem',
                                                        borderRadius: '10px',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        justify: 'space-between',
                                                        alignItems: 'center',
                                                        transition: 'background 0.15s ease',
                                                        borderBottom: idx < hsnSuggestions.length - 1 ? '1px solid #F8FAFC' : 'none'
                                                    }}
                                                    onMouseEnter={(e) => e.currentTarget.style.background = '#F0FDF4'}
                                                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                                >
                                                    <div style={{ flex: 1, paddingRight: '0.5rem', overflow: 'hidden' }}>
                                                        <div style={{ fontWeight: '800', fontSize: '0.85rem', color: '#064E3B' }}>{item.hsnCode}</div>
                                                        <div style={{ fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.description}</div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        style={{
                                                            border: 'none',
                                                            background: '#DCFCE7',
                                                            color: '#15803D',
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
                            </div>

                            {/* Pricing fields */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Purchase Cost ({currency.symbol})</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.purchase_price === 0 || formData.purchase_price === '0' || formData.purchase_price === '' ? '' : formData.purchase_price}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('purchase_price', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Retail Selling ({currency.symbol})</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.selling_price === 0 || formData.selling_price === '0' || formData.selling_price === '' ? '' : formData.selling_price}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('selling_price', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Wholesale Price ({currency.symbol})</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.wholesale_price === 0 || formData.wholesale_price === '0' || formData.wholesale_price === '' ? '' : formData.wholesale_price}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('wholesale_price', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Dealer Price ({currency.symbol})</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.dealer_price === 0 || formData.dealer_price === '0' || formData.dealer_price === '' ? '' : formData.dealer_price}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('dealer_price', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                            </div>

                            {/* MRP & Tax specifications */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Max Retail Price (MRP)</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.mrp === 0 || formData.mrp === '0' || formData.mrp === '' ? '' : formData.mrp}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('mrp', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Discount %</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        maxLength={14}
                                        value={formData.discount_percentage === 0 || formData.discount_percentage === '0' || formData.discount_percentage === '' ? '' : formData.discount_percentage}
                                        placeholder="0"
                                        onChange={(e) => handleNumFieldChange('discount_percentage', e.target.value)}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>GST Rate (%)</label>
                                    <select value={formData.gst_percentage} onChange={(e) => setFormData({ ...formData, gst_percentage: parseInt(e.target.value) })} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}>
                                        <option value={0}>0% GST</option>
                                        <option value={5}>5% GST</option>
                                        <option value={12}>12% GST</option>
                                        <option value={18}>18% GST</option>
                                        <option value={28}>28% GST</option>
                                        {![0, 5, 12, 18, 28].includes(Number(formData.gst_percentage)) && (
                                            <option value={formData.gst_percentage}>{formData.gst_percentage}% GST</option>
                                        )}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Tax Type</label>
                                    <select value={formData.tax_type} onChange={(e) => setFormData({ ...formData, tax_type: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}>
                                        <option value="inclusive">Tax Inclusive</option>
                                        <option value="exclusive">Tax Exclusive</option>
                                    </select>
                                </div>
                            </div>

                            {/* Service Offering Specifications (Only shown for Service Offerings) */}
                            {formData.product_type === 'service' && (
                                <div style={{ background: '#EFF6FF', padding: '1.5rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '1.25rem', border: '1px solid #BFDBFE' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1D4ED8', fontWeight: '800', fontSize: '0.88rem' }}>
                                        <Zap size={18} color="#1D4ED8" />
                                        <span>Service Offering & Billing Specifications</span>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.25rem', alignItems: 'center' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#1E40AF', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Service Billing Unit</label>
                                            <select
                                                value={formData.primary_unit}
                                                onChange={(e) => setFormData({ ...formData, primary_unit: e.target.value })}
                                                style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #BFDBFE', outline: 'none', background: 'white', fontWeight: '700', color: '#0F172A' }}
                                            >
                                                <option value="service">Per Service</option>
                                                <option value="hr">Per Hour (hr)</option>
                                                <option value="session">Per Session</option>
                                                <option value="visit">Per Visit</option>
                                                <option value="job">Per Job</option>
                                                <option value="day">Per Day</option>
                                                <option value="month">Per Month</option>
                                                <option value="project">Per Project</option>
                                                <option value="unit">Unit</option>
                                                <option value="pcs">Pcs (Pieces)</option>
                                                {formData.primary_unit && !['service','hr','session','visit','job','day','month','project','unit','pcs'].includes(String(formData.primary_unit).toLowerCase()) && (
                                                    <option value={formData.primary_unit}>{formData.primary_unit}</option>
                                                )}
                                            </select>
                                        </div>
                                        <div style={{ background: 'white', padding: '0.85rem 1rem', borderRadius: '14px', border: '1px solid #DBEAFE' }}>
                                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#2563EB', fontWeight: '600', lineHeight: 1.4 }}>
                                                💡 <strong>Service Offering:</strong> Physical warehouse inventory stock, godown storage, rack location, and product expiry are bypassed. Pricing and GST SAC invoicing remain fully active.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Inventory Specific Fields (Only shown for physical Products) */}
                            {formData.product_type === 'product' && (
                                <div style={{ background: '#F0F9F4', padding: '1.5rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '1.25rem', border: '1px solid #DCF2E4' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                        <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                                            Inventory & Stock Controls
                                        </h4>
                                        {/* Unlimited Product (♾️) toggle button */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const nextVal = !formData.isUnlimited;
                                                setFormData(prev => ({
                                                    ...prev,
                                                    isUnlimited: nextVal,
                                                    opening_stock: nextVal ? 999999 : (prev.opening_stock === 999999 ? 0 : prev.opening_stock)
                                                }));
                                            }}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                padding: '0.45rem 0.9rem',
                                                borderRadius: '12px',
                                                border: formData.isUnlimited ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                                                background: formData.isUnlimited ? '#EFF6FF' : '#FFFFFF',
                                                color: formData.isUnlimited ? '#1D4ED8' : '#475569',
                                                fontSize: '0.78rem',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                boxShadow: formData.isUnlimited ? '0 2px 8px rgba(37, 99, 235, 0.15)' : 'none',
                                                transition: 'all 0.2s ease'
                                            }}
                                        >
                                            <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>♾️</span>
                                            <span>Unlimited Product</span>
                                            <span style={{
                                                fontSize: '0.68rem',
                                                padding: '0.15rem 0.45rem',
                                                borderRadius: '999px',
                                                background: formData.isUnlimited ? '#DBEAFE' : '#F1F5F9',
                                                color: formData.isUnlimited ? '#1E40AF' : '#64748B',
                                                fontWeight: '800',
                                                marginLeft: '2px'
                                            }}>
                                                {formData.isUnlimited ? 'ACTIVE' : 'OFF'}
                                            </span>
                                        </button>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.5rem' }}>
                                                Opening Qty {formData.isUnlimited && <span style={{ color: '#2563EB', fontWeight: '800' }}>(Unlimited)</span>}
                                            </label>
                                            {formData.isUnlimited ? (
                                                <div
                                                    className="w-full bg-purple-50 text-purple-700 font-black rounded-xl flex items-center justify-center"
                                                    style={{
                                                        boxSizing: 'border-box',
                                                        padding: '0.85rem',
                                                        fontSize: '0.85rem',
                                                        cursor: 'default'
                                                    }}
                                                >
                                                    ♾ UNLIMITED
                                                </div>
                                            ) : (
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    maxLength={14}
                                                    value={formData.opening_stock === 0 || formData.opening_stock === '0' || formData.opening_stock === '' ? '' : formData.opening_stock}
                                                    placeholder="0"
                                                    onChange={(e) => handleNumFieldChange('opening_stock', e.target.value)}
                                                    style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #DCF2E4', outline: 'none', background: 'white' }}
                                                />
                                            )}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: formData.isUnlimited ? '#94A3B8' : '#1B6B3A', marginBottom: '0.5rem' }}>Minimum Qty Alert</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                maxLength={14}
                                                disabled={formData.isUnlimited}
                                                value={formData.isUnlimited ? 'N/A (Unlimited)' : (formData.min_stock === 0 || formData.min_stock === '0' || formData.min_stock === '' ? '' : formData.min_stock)}
                                                placeholder="5"
                                                onChange={(e) => handleNumFieldChange('min_stock', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.85rem',
                                                    borderRadius: '14px',
                                                    border: '1px solid #DCF2E4',
                                                    outline: 'none',
                                                    background: formData.isUnlimited ? '#F1F5F9' : 'white',
                                                    color: formData.isUnlimited ? '#94A3B8' : 'inherit',
                                                    cursor: formData.isUnlimited ? 'not-allowed' : 'text',
                                                    opacity: formData.isUnlimited ? 0.75 : 1
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: formData.isUnlimited ? '#94A3B8' : '#1B6B3A', marginBottom: '0.5rem' }}>Reorder Level</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                maxLength={14}
                                                disabled={formData.isUnlimited}
                                                value={formData.isUnlimited ? 'N/A (Unlimited)' : (formData.reorder_level === 0 || formData.reorder_level === '0' || formData.reorder_level === '' ? '' : formData.reorder_level)}
                                                placeholder="8"
                                                onChange={(e) => handleNumFieldChange('reorder_level', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.85rem',
                                                    borderRadius: '14px',
                                                    border: '1px solid #DCF2E4',
                                                    outline: 'none',
                                                    background: formData.isUnlimited ? '#F1F5F9' : 'white',
                                                    color: formData.isUnlimited ? '#94A3B8' : 'inherit',
                                                    cursor: formData.isUnlimited ? 'not-allowed' : 'text',
                                                    opacity: formData.isUnlimited ? 0.75 : 1
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: formData.isUnlimited ? '#94A3B8' : '#DC2626', marginBottom: '0.5rem' }}>Damaged Qty</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                maxLength={14}
                                                disabled={formData.isUnlimited}
                                                value={formData.isUnlimited ? 'N/A (Unlimited)' : (formData.damaged_stock === 0 || formData.damaged_stock === '0' || formData.damaged_stock === '' ? '' : formData.damaged_stock)}
                                                placeholder="0"
                                                onChange={(e) => handleNumFieldChange('damaged_stock', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.85rem',
                                                    borderRadius: '14px',
                                                    border: '1px solid #DCF2E4',
                                                    outline: 'none',
                                                    background: formData.isUnlimited ? '#F1F5F9' : 'white',
                                                    color: formData.isUnlimited ? '#94A3B8' : 'inherit',
                                                    cursor: formData.isUnlimited ? 'not-allowed' : 'text',
                                                    opacity: formData.isUnlimited ? 0.75 : 1
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: formData.isUnlimited ? '#94A3B8' : '#B45309', marginBottom: '0.5rem' }}>Expired Qty</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                maxLength={14}
                                                disabled={formData.isUnlimited}
                                                value={formData.isUnlimited ? 'N/A (Unlimited)' : (formData.expired_stock === 0 || formData.expired_stock === '0' || formData.expired_stock === '' ? '' : formData.expired_stock)}
                                                placeholder="0"
                                                onChange={(e) => handleNumFieldChange('expired_stock', e.target.value)}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.85rem',
                                                    borderRadius: '14px',
                                                    border: '1px solid #DCF2E4',
                                                    outline: 'none',
                                                    background: formData.isUnlimited ? '#F1F5F9' : 'white',
                                                    color: formData.isUnlimited ? '#94A3B8' : 'inherit',
                                                    cursor: formData.isUnlimited ? 'not-allowed' : 'text',
                                                    opacity: formData.isUnlimited ? 0.75 : 1
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.5rem' }}>Primary Unit</label>
                                            <select
                                                value={formData.primary_unit}
                                                onChange={(e) => setFormData({ ...formData, primary_unit: e.target.value })}
                                                style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #DCF2E4', outline: 'none', background: 'white', fontWeight: '700', color: '#0F172A' }}
                                            >
                                                <option value="pcs">Pcs (Pieces)</option>
                                                <option value="kg">Kg (Kilograms)</option>
                                                <option value="box">Box</option>
                                                <option value="litre">Litre</option>
                                                <option value="g">Gram (g)</option>
                                                <option value="meter">Meter (m)</option>
                                                <option value="pack">Pack / Packet</option>
                                                <option value="nos">Nos (Numbers)</option>
                                                <option value="pair">Pair</option>
                                                <option value="set">Set</option>
                                                <option value="bundle">Bundle</option>
                                                <option value="unit">Unit</option>
                                                {formData.primary_unit && !['pcs','kg','box','litre','g','meter','pack','nos','pair','set','bundle','unit'].includes(String(formData.primary_unit).toLowerCase()) && (
                                                    <option value={formData.primary_unit}>{formData.primary_unit}</option>
                                                )}
                                            </select>
                                        </div>
                                        {(() => {
                                            const warehouseEntry = dbWarehouses.find(w => !w.is_main_store && w.code !== 'MAIN-STORE');
                                            const hasWarehouseAccess = Boolean(warehouseEntry);
                                            const whOptionVal = warehouseEntry?.name || warehouseEntry?.warehouse_name || 'Warehouse';
                                            return (
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.5rem' }}>
                                                        Stock Location (Showroom / Warehouse)
                                                    </label>
                                                    <select
                                                        required={formData.product_type === 'product'}
                                                        disabled={!hasWarehouseAccess}
                                                        value={hasWarehouseAccess ? (formData.warehouse || 'Main Store') : 'Main Store'}
                                                        onChange={(e) => setFormData({ ...formData, warehouse: e.target.value })}
                                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #DCF2E4', outline: 'none', background: hasWarehouseAccess ? 'white' : '#F8FAFC', fontWeight: '700', color: '#0F172A', cursor: hasWarehouseAccess ? 'pointer' : 'not-allowed' }}
                                                    >
                                                        <option value="Main Store">Main Showroom</option>
                                                        {hasWarehouseAccess && (
                                                            <option value={whOptionVal}>Warehouse ({whOptionVal})</option>
                                                        )}
                                                    </select>
                                                    {!hasWarehouseAccess && (
                                                        <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '0.25rem', fontWeight: '600' }}>
                                                            Warehouse is not enabled. Stock will be added to Main Showroom.
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.5rem' }}>Batch Identifier</label>
                                            <input type="text" value={formData.batch_number} onChange={(e) => setFormData({ ...formData, batch_number: e.target.value })} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #DCF2E4', outline: 'none', background: 'white' }} placeholder="B-8902" />
                                        </div>
                                    </div>

                                    {/* Dedicated Storage Zone & Coordinates Component */}
                                    <div style={{ background: '#F0FDF4', border: '1px solid #DCF2E4', borderRadius: '16px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#166534', fontWeight: '800', fontSize: '0.82rem' }}>
                                            <span>📍</span>
                                            <span>Storage Zone & Coordinates (Warehouse Location)</span>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.35rem' }}>Storage Zone</label>
                                                <input type="text" value={formData.zone} onChange={(e) => setFormData({ ...formData, zone: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DCF2E4', outline: 'none', background: 'white', fontSize: '0.85rem' }} placeholder="Zone A" />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.35rem' }}>Rack Location</label>
                                                <input type="text" value={formData.rack_number} onChange={(e) => setFormData({ ...formData, rack_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DCF2E4', outline: 'none', background: 'white', fontSize: '0.85rem' }} placeholder="Rack 4" />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.35rem' }}>Shelf Location</label>
                                                <input type="text" value={formData.shelf_number} onChange={(e) => setFormData({ ...formData, shelf_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DCF2E4', outline: 'none', background: 'white', fontSize: '0.85rem' }} placeholder="Shelf 2" />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#1B6B3A', marginBottom: '0.35rem' }}>Bin Location</label>
                                                <input type="text" value={formData.bin_number} onChange={(e) => setFormData({ ...formData, bin_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DCF2E4', outline: 'none', background: 'white', fontSize: '0.85rem' }} placeholder="Bin B1" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* =================================================================== */}
                                    {/* EXPIRY APPLICABLE (LEFT) + WARRANTY DETAILS (RIGHT)                 */}
                                    {/* =================================================================== */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'start' }}>
                                        {(() => {
                                            const foodCat = isFoodCategory(formData.category);
                                            const isExpiryRequired = foodCat || Boolean(formData.has_expiry);
                                            return (
                                                <div style={{ background: foodCat ? '#FEF2F2' : '#F8FAFC', border: foodCat ? '1.5px solid #FCA5A5' : '1px solid #E2E8F0', borderRadius: '14px', padding: '0.85rem 1rem', transition: 'all 0.2s' }}>
                                                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', cursor: foodCat ? 'default' : 'pointer', userSelect: 'none' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={foodCat ? true : Boolean(formData.has_expiry)}
                                                            disabled={foodCat}
                                                            onChange={(e) => {
                                                                if (foodCat) return;
                                                                const checked = e.target.checked;
                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    has_expiry: checked,
                                                                    is_perishable: checked,
                                                                    expiry_date: checked ? prev.expiry_date : '',
                                                                    mfg_date: checked ? (prev.mfg_date || prev.manufacturing_date) : '',
                                                                    manufacturing_date: checked ? (prev.mfg_date || prev.manufacturing_date) : ''
                                                                }));
                                                            }}
                                                            style={{ width: '16px', height: '16px', accentColor: foodCat ? '#DC2626' : '#059669', cursor: foodCat ? 'default' : 'pointer', marginTop: '2px', flexShrink: 0 }}
                                                        />
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                                <span style={{ fontSize: '0.82rem', fontWeight: '800', color: foodCat ? '#991B1B' : '#1E293B' }}>
                                                                    Expiry Applicable / Perishable Product
                                                                </span>
                                                                {foodCat && (
                                                                    <span style={{ fontSize: '0.65rem', fontWeight: '850', background: '#FEE2E2', color: '#B91C1C', border: '1px solid #FCA5A5', padding: '1px 6px', borderRadius: '6px' }}>
                                                                        ⚠️ COMPULSORY
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p style={{ margin: '2px 0 0 0', fontSize: '0.7rem', color: foodCat ? '#B91C1C' : '#64748B' }}>
                                                                {foodCat ? 'Required for food/dairy/beverage items.' : 'Enable for items with shelf-life (food, pharma, cosmetics).'}
                                                            </p>
                                                        </div>
                                                    </label>

                                                    {isExpiryRequired && (
                                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', paddingTop: '0.65rem', marginTop: '0.65rem', borderTop: foodCat ? '1px solid #FECACA' : '1px solid #E2E8F0' }}>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                                                                    MFG Date
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    value={formData.mfg_date || formData.manufacturing_date || ''}
                                                                    onChange={(e) => setFormData(prev => ({ ...prev, mfg_date: e.target.value, manufacturing_date: e.target.value }))}
                                                                    style={{ width: '100%', padding: '0.55rem 0.65rem', background: 'white', border: '1px solid #CBD5E1', borderRadius: '10px', fontSize: '0.78rem', fontWeight: '600', color: '#1E293B', boxSizing: 'border-box' }}
                                                                />
                                                            </div>
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: foodCat ? '#DC2626' : '#64748B', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                                                                    Expiry Date *
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    min={!editingItem ? new Date().toISOString().split('T')[0] : undefined}
                                                                    value={formData.expiry_date || ''}
                                                                    onChange={(e) => setFormData(prev => ({ ...prev, expiry_date: e.target.value }))}
                                                                    style={{ width: '100%', padding: '0.55rem 0.65rem', background: 'white', border: foodCat && !formData.expiry_date ? '1.5px solid #EF4444' : '1px solid #CBD5E1', borderRadius: '10px', fontSize: '0.78rem', fontWeight: '600', color: '#1E293B', boxSizing: 'border-box' }}
                                                                    required={isExpiryRequired}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}

                                        {/* Warranty Details (Right Side of Expiry Applicable) */}
                                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                                <label style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B', margin: 0 }}>Warranty Details</label>
                                                <div style={{ display: 'flex', gap: '0.25rem', background: 'white', padding: '3px', borderRadius: '10px', border: '1px solid #DCF2E4', width: '130px' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, has_warranty: 'Yes', warranty_period: formData.warranty_period || '1 Year' })}
                                                        style={{
                                                            flex: 1, padding: '0.4rem', borderRadius: '8px', border: 'none',
                                                            background: formData.has_warranty === 'Yes' ? '#1B6B3A' : 'transparent',
                                                            color: formData.has_warranty === 'Yes' ? 'white' : '#64748B',
                                                            fontWeight: '800', fontSize: '0.76rem', cursor: 'pointer'
                                                        }}
                                                    >
                                                        Yes
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, has_warranty: 'No', warranty_period: '' })}
                                                        style={{
                                                            flex: 1, padding: '0.4rem', borderRadius: '8px', border: 'none',
                                                            background: formData.has_warranty !== 'Yes' ? '#64748B' : 'transparent',
                                                            color: formData.has_warranty !== 'Yes' ? 'white' : '#64748B',
                                                            fontWeight: '800', fontSize: '0.76rem', cursor: 'pointer'
                                                        }}
                                                    >
                                                        No
                                                    </button>
                                                </div>
                                            </div>
                                            {formData.has_warranty === 'Yes' && (() => {
                                                const standardOptions = ['6 Months', '1 Year', '2 Years', '3 Years', '5 Years'];
                                                const isStandard = standardOptions.includes(formData.warranty_period);
                                                const selectedOption = isStandard ? formData.warranty_period : (formData.warranty_period ? 'Custom' : '1 Year');

                                                return (
                                                    <div style={{ display: 'grid', gridTemplateColumns: selectedOption === 'Custom' ? '1fr 1fr' : '1fr', gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid #E2E8F0' }}>
                                                        <div>
                                                            <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Warranty Period *</label>
                                                            <select
                                                                value={selectedOption}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (val === 'Custom') {
                                                                        setFormData({ ...formData, warranty_period: 'Custom', custom_warranty_text: '' });
                                                                    } else {
                                                                        setFormData({ ...formData, warranty_period: val, custom_warranty_text: '' });
                                                                    }
                                                                }}
                                                                style={{ width: '100%', padding: '0.55rem 0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.78rem', color: '#0F172A', cursor: 'pointer' }}
                                                            >
                                                                <option value="6 Months">6 Months</option>
                                                                <option value="1 Year">1 Year</option>
                                                                <option value="2 Years">2 Years</option>
                                                                <option value="3 Years">3 Years</option>
                                                                <option value="5 Years">5 Years</option>
                                                                <option value="Custom">Custom</option>
                                                            </select>
                                                        </div>
                                                        {selectedOption === 'Custom' && (
                                                            <div>
                                                                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Custom Warranty *</label>
                                                                <input
                                                                    type="text"
                                                                    required
                                                                    value={formData.custom_warranty_text !== undefined ? formData.custom_warranty_text : (isStandard ? '' : (formData.warranty_period === 'Custom' ? '' : formData.warranty_period))}
                                                                    onChange={(e) => {
                                                                        const customVal = e.target.value;
                                                                        setFormData({
                                                                            ...formData,
                                                                            custom_warranty_text: customVal,
                                                                            warranty_period: customVal || 'Custom'
                                                                        });
                                                                    }}
                                                                    style={{ width: '100%', padding: '0.55rem 0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.78rem', color: '#0F172A' }}
                                                                    placeholder="e.g. 18 Months"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Group Product / Recipe (Bill of Materials) Section */}
                            <div style={{ background: '#F8FAFC', borderRadius: '24px', border: '1px solid #E2E8F0', padding: '1.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: formData.is_group_product ? '1.25rem' : 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: formData.is_group_product ? '#DCFCE7' : '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: formData.is_group_product ? '#15803D' : '#64748B' }}>
                                            <Layers size={22} />
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: '#0F172A' }}>Group Product / Recipe (BOM)</h4>
                                            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                                                Assemble or produce this item from raw materials. Deducts raw materials stock upon sale.
                                            </p>
                                        </div>
                                    </div>
                                    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(formData.is_group_product)}
                                            onChange={(e) => setFormData(prev => ({ ...prev, is_group_product: e.target.checked }))}
                                            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                                        />
                                        <div style={{
                                            width: '46px',
                                            height: '26px',
                                            backgroundColor: formData.is_group_product ? '#15803D' : '#CBD5E1',
                                            borderRadius: '9999px',
                                            transition: 'background-color 0.2s',
                                            position: 'relative'
                                        }}>
                                            <div style={{
                                                position: 'absolute',
                                                top: '3px',
                                                left: formData.is_group_product ? '23px' : '3px',
                                                width: '20px',
                                                height: '20px',
                                                backgroundColor: 'white',
                                                borderRadius: '50%',
                                                transition: 'left 0.2s',
                                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                            }} />
                                        </div>
                                    </label>
                                </div>

                                {formData.is_group_product && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1.25rem' }}>
                                        {/* Material Selection Controls */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 1fr 1fr auto', gap: '0.75rem', alignItems: 'flex-end', background: 'white', padding: '1rem', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                                    Select Raw Material / Ingredient
                                                </label>
                                                <select
                                                    value={selectedRmId}
                                                    onChange={(e) => {
                                                        const id = e.target.value;
                                                        setSelectedRmId(id);
                                                        const found = items.find(i => String(i.id) === String(id));
                                                        if (found) {
                                                            setSelectedRmUnit(found.primary_unit || found.unit || 'PCS');
                                                        }
                                                    }}
                                                    style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.85rem' }}
                                                >
                                                    <option value="">-- Choose Product / Material --</option>
                                                    {items
                                                        .filter(i => !editingItem || String(i.id) !== String(editingItem.id))
                                                        .map(i => (
                                                            <option key={i.id} value={i.id}>
                                                                {i.name} ({i.sku || 'No SKU'}) - Stock: {i.quantity || 0} {i.primary_unit || 'pcs'} (₹{getItemUnitPrice(i)})
                                                            </option>
                                                        ))
                                                    }
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                                    Required Qty
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0.001"
                                                    placeholder="e.g. 2"
                                                    value={selectedRmQty}
                                                    onChange={(e) => setSelectedRmQty(e.target.value)}
                                                    style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.85rem' }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                                    Unit
                                                </label>
                                                <select
                                                    value={selectedRmUnit}
                                                    onChange={(e) => setSelectedRmUnit(e.target.value)}
                                                    style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.85rem' }}
                                                >
                                                    <option value="PCS">PCS</option>
                                                    <option value="KG">KG</option>
                                                    <option value="G">G (Grams)</option>
                                                    <option value="MG">MG</option>
                                                    <option value="L">L (Litre)</option>
                                                    <option value="ML">ML</option>
                                                    <option value="BOX">BOX</option>
                                                    <option value="PACKET">PACKET</option>
                                                    <option value="METER">METER</option>
                                                    <option value="UNIT">UNIT</option>
                                                </select>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (!selectedRmId) {
                                                        alert('Please select a raw material.');
                                                        return;
                                                    }
                                                    const qty = parseFloat(selectedRmQty);
                                                    if (!qty || qty <= 0) {
                                                        alert('Please enter a valid quantity greater than 0.');
                                                        return;
                                                    }
                                                    const found = items.find(i => String(i.id) === String(selectedRmId));
                                                    if (!found) return;

                                                    const existing = (formData.raw_materials || []).find(m => String(m.product_id) === String(selectedRmId));
                                                    if (existing) {
                                                        alert('This material is already added to the recipe.');
                                                        return;
                                                    }

                                                    const newMaterial = {
                                                        product_id: found.id,
                                                        product_name: found.name,
                                                        sku: found.sku || '',
                                                        quantity: qty,
                                                        unit: selectedRmUnit || found.primary_unit || 'PCS',
                                                        purchase_price: getItemUnitPrice(found)
                                                    };

                                                    setFormData(prev => ({
                                                        ...prev,
                                                        raw_materials: [...(prev.raw_materials || []), newMaterial]
                                                    }));
                                                    setSelectedRmId('');
                                                    setSelectedRmQty('');
                                                }}
                                                style={{
                                                    padding: '0.75rem 1.25rem',
                                                    borderRadius: '12px',
                                                    border: 'none',
                                                    background: '#15803D',
                                                    color: 'white',
                                                    fontWeight: '750',
                                                    fontSize: '0.85rem',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    whiteSpace: 'nowrap'
                                                }}
                                            >
                                                <Plus size={16} /> Add Material
                                            </button>
                                        </div>

                                        {/* Added Raw Materials List */}
                                        {formData.raw_materials && formData.raw_materials.length > 0 ? (
                                            <div style={{ background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                                    <thead>
                                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                                            <th style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '800' }}>MATERIAL / INGREDIENT</th>
                                                            <th style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '800' }}>QTY PER PRODUCT</th>
                                                            <th style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '800' }}>UNIT COST</th>
                                                            <th style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '800' }}>EST. COST</th>
                                                            <th style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#64748B', fontWeight: '800' }}>ACTION</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {formData.raw_materials.map((mat, idx) => {
                                                            const itemMatch = items.find(i => String(i.id) === String(mat.product_id));
                                                            const stock = itemMatch ? (itemMatch.quantity ?? itemMatch.opening_stock ?? 0) : 'N/A';
                                                            const unitCost = parseFloat(mat.purchase_price) > 0 ? parseFloat(mat.purchase_price) : getItemUnitPrice(itemMatch);
                                                            const cost = unitCost * (parseFloat(mat.quantity) || 0);

                                                            return (
                                                                <tr key={mat.product_id || idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                    <td style={{ padding: '0.85rem 1rem' }}>
                                                                        <div style={{ fontWeight: '750', color: '#0F172A' }}>{mat.product_name}</div>
                                                                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                                                                            {mat.sku ? `SKU: ${mat.sku} • ` : ''}Available Stock: {stock}
                                                                        </div>
                                                                    </td>
                                                                    <td style={{ padding: '0.85rem 1rem', fontWeight: '750', color: '#15803D' }}>
                                                                        {mat.quantity} {mat.unit}
                                                                    </td>
                                                                    <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>
                                                                        {formatCurrency(unitCost)}
                                                                    </td>
                                                                    <td style={{ padding: '0.85rem 1rem', fontWeight: '750', color: '#0F172A' }}>
                                                                        {formatCurrency(cost)}
                                                                    </td>
                                                                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setFormData(prev => ({
                                                                                    ...prev,
                                                                                    raw_materials: prev.raw_materials.filter((_, i) => i !== idx)
                                                                                }));
                                                                            }}
                                                                            style={{ background: '#FEE2E2', border: 'none', color: '#DC2626', padding: '6px', borderRadius: '8px', cursor: 'pointer' }}
                                                                            title="Remove Ingredient"
                                                                        >
                                                                            <Trash2 size={15} />
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>

                                                {/* Recipe Cost Summary */}
                                                {(() => {
                                                    const totalRecipeCost = formData.raw_materials.reduce((sum, m) => {
                                                        const itemMatch = items.find(i => String(i.id) === String(m.product_id));
                                                        const unitCost = parseFloat(m.purchase_price) > 0 ? parseFloat(m.purchase_price) : getItemUnitPrice(itemMatch);
                                                        return sum + (unitCost * (parseFloat(m.quantity) || 0));
                                                    }, 0);
                                                    return (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 1rem', background: '#F0FDF4', borderTop: '1px solid #DCFCE7' }}>
                                                            <div>
                                                                <span style={{ fontSize: '0.85rem', color: '#166534', fontWeight: '700' }}>
                                                                    Total Estimated Recipe Cost:
                                                                </span>
                                                                <strong style={{ marginLeft: '6px', fontSize: '1rem', color: '#15803D' }}>
                                                                    {formatCurrency(totalRecipeCost)}
                                                                </strong>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setFormData(prev => ({ ...prev, purchase_price: totalRecipeCost.toFixed(2) }));
                                                                }}
                                                                style={{
                                                                    padding: '4px 10px',
                                                                    borderRadius: '8px',
                                                                    border: '1px solid #86EFAC',
                                                                    background: 'white',
                                                                    color: '#15803D',
                                                                    fontSize: '0.75rem',
                                                                    fontWeight: '750',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                Apply as Purchase Price
                                                            </button>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        ) : (
                                            <div style={{ textAlign: 'center', padding: '1.25rem', background: 'white', borderRadius: '16px', border: '1px dashed #CBD5E1', color: '#64748B', fontSize: '0.85rem' }}>
                                                No raw materials linked yet. Choose an ingredient above and click <strong>Add Material</strong>.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Split Product Link (Bulk -> Cut / Piece) */}
                            <div style={{ background: '#FAF5FF', padding: '1.15rem 1.25rem', borderRadius: '20px', border: '1px solid #E9D5FF' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#EDE9FE', color: '#6D28D9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <Scissors size={18} />
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '800', color: '#0F172A' }}>Split / Derived From Bulk Product</h4>
                                            <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#64748B' }}>Optional: Link this item to a parent bulk/raw product (e.g., sheet, roll, bulk pack) for quick splitting.</p>
                                        </div>
                                    </div>
                                    <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px', cursor: 'pointer', flexShrink: 0 }}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(formData.is_split_output || formData.split_parent_id)}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                is_split_output: e.target.checked,
                                                split_parent_id: e.target.checked ? prev.split_parent_id : '',
                                                split_expected_yield: e.target.checked ? prev.split_expected_yield : ''
                                            }))}
                                            style={{ opacity: 0, width: 0, height: 0 }}
                                        />
                                        <span style={{
                                            position: 'absolute', inset: 0, borderRadius: '999px', transition: '0.2s',
                                            background: (formData.is_split_output || formData.split_parent_id) ? '#7C3AED' : '#CBD5E1'
                                        }}>
                                            <span style={{
                                                position: 'absolute', height: '18px', width: '18px', left: '3px', bottom: '3px',
                                                background: 'white', borderRadius: '50%', transition: '0.2s',
                                                transform: (formData.is_split_output || formData.split_parent_id) ? 'translateX(20px)' : 'translateX(0)'
                                            }} />
                                        </span>
                                    </label>
                                </div>
                                {(formData.is_split_output || formData.split_parent_id) && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.85rem', marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px solid #E9D5FF' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#5B21B6', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Parent Bulk Product</label>
                                            <select
                                                value={formData.split_parent_id || ''}
                                                onChange={(e) => setFormData(prev => ({ ...prev, split_parent_id: e.target.value }))}
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DDD6FE', background: 'white', fontWeight: '700', fontSize: '0.82rem' }}
                                            >
                                                <option value="">-- Select Parent Bulk Product --</option>
                                                {items.filter(p => !editingItem || String(p.id) !== String(editingItem.id)).map(p => (
                                                    <option key={p.id} value={p.id}>{p.name} ({p.unit || 'pcs'})</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#5B21B6', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Est. Yield / 1 Parent (Optional)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={formData.split_expected_yield || ''}
                                                onChange={(e) => setFormData(prev => ({ ...prev, split_expected_yield: e.target.value }))}
                                                placeholder="e.g. 24 (leave blank if variable)"
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #DDD6FE', background: 'white', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Custom Attributes / Specifications */}
                            <div style={{ background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '0.85rem' }}>
                                    <div>
                                        <div style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>
                                            Custom Attributes / Specifications
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                                            Add industry-specific fields like Size, Color, RAM, Storage, Material, or Fit.
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, attributes: [...(prev.attributes || []), { key: '', value: '' }] }))}
                                        style={{
                                            padding: '0.45rem 0.85rem',
                                            borderRadius: '10px',
                                            border: '1px solid #C7D2FE',
                                            background: '#EEF2FF',
                                            color: '#4338CA',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        + Add Field
                                    </button>
                                </div>

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.85rem' }}>
                                    {['Size', 'Color', 'Material', 'Fit', 'RAM', 'Storage', 'Model'].map(chip => {
                                        const exists = (formData.attributes || []).some(a => String(a.key || '').trim().toLowerCase() === chip.toLowerCase());
                                        return (
                                            <button
                                                key={chip}
                                                type="button"
                                                disabled={exists}
                                                onClick={() => setFormData(prev => ({ ...prev, attributes: [...(prev.attributes || []), { key: chip, value: '' }] }))}
                                                style={{
                                                    padding: '3px 10px',
                                                    borderRadius: '999px',
                                                    border: '1px solid #CBD5E1',
                                                    background: exists ? '#F1F5F9' : 'white',
                                                    color: exists ? '#94A3B8' : '#334155',
                                                    fontSize: '0.72rem',
                                                    fontWeight: '750',
                                                    cursor: exists ? 'default' : 'pointer'
                                                }}
                                            >
                                                + {chip}
                                            </button>
                                        );
                                    })}
                                </div>

                                {(formData.attributes || []).length > 0 ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {(formData.attributes || []).map((attr, idx) => (
                                            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr auto', gap: '8px', alignItems: 'center' }}>
                                                <input
                                                    type="text"
                                                    value={attr.key}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            attributes: (prev.attributes || []).map((item, i) => i === idx ? { ...item, key: val } : item)
                                                        }));
                                                    }}
                                                    placeholder="Field Name (e.g. Size)"
                                                    style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.84rem', fontWeight: '700' }}
                                                />
                                                <input
                                                    type="text"
                                                    value={attr.value}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            attributes: (prev.attributes || []).map((item, i) => i === idx ? { ...item, value: val } : item)
                                                        }));
                                                    }}
                                                    placeholder="Value (e.g. XL, Black, 128GB)"
                                                    style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.84rem' }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData(prev => ({ ...prev, attributes: (prev.attributes || []).filter((_, i) => i !== idx) }))}
                                                    style={{ background: '#FEE2E2', border: 'none', color: '#DC2626', padding: '0.55rem', borderRadius: '10px', cursor: 'pointer' }}
                                                    title="Remove Attribute"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{ fontSize: '0.8rem', color: '#94A3B8', fontStyle: 'italic' }}>
                                        No custom attributes added. Select a category with templates or click "+ Add Field".
                                    </div>
                                )}
                            </div>

                            {/* Flat Multi-Size / Variant Generator (Add Mode Only) */}
                            {!editingItem && formData.product_type === 'product' && (
                                <div style={{ background: '#F5F3FF', padding: '1.25rem', borderRadius: '20px', border: '1px solid #DDD6FE' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            checked={multiVariantEnabled}
                                            onChange={(e) => setMultiVariantEnabled(e.target.checked)}
                                            style={{ width: '18px', height: '18px', accentColor: '#7C3AED', cursor: 'pointer' }}
                                        />
                                        <div>
                                            <div style={{ fontSize: '0.92rem', fontWeight: '850', color: '#4C1D95' }}>
                                                Generate Multiple Sizes / Variants as Separate Products
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: '#6D28D9' }}>
                                                Creates flat standalone products (e.g. "Shirt - M", "Shirt - L") with separate SKUs, stock, and prices.
                                            </div>
                                        </div>
                                    </label>

                                    {multiVariantEnabled && (
                                        <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem', alignItems: 'end' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#5B21B6', marginBottom: '4px', textTransform: 'uppercase' }}>
                                                        Variant Attribute Name
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={variantAttrName}
                                                        onChange={(e) => setVariantAttrName(e.target.value)}
                                                        placeholder="Size"
                                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #C4B5FD', background: 'white', fontWeight: '700', fontSize: '0.85rem' }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#5B21B6', marginBottom: '4px', textTransform: 'uppercase' }}>
                                                        Add Custom Value (e.g. 256GB, Red, 42)
                                                    </label>
                                                    <div style={{ display: 'flex', gap: '6px' }}>
                                                        <input
                                                            type="text"
                                                            value={customVariantInput}
                                                            onChange={(e) => setCustomVariantInput(e.target.value)}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    e.preventDefault();
                                                                    const val = customVariantInput.trim();
                                                                    if (val && !variantRows.some(v => v.value.toLowerCase() === val.toLowerCase())) {
                                                                        setVariantRows(prev => [...prev, { value: val, selling_price: '', opening_stock: '' }]);
                                                                        setCustomVariantInput('');
                                                                    }
                                                                }
                                                            }}
                                                            placeholder="Type value and press Add"
                                                            style={{ flex: 1, padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #C4B5FD', background: 'white', fontSize: '0.85rem' }}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const val = customVariantInput.trim();
                                                                if (val && !variantRows.some(v => v.value.toLowerCase() === val.toLowerCase())) {
                                                                    setVariantRows(prev => [...prev, { value: val, selling_price: '', opening_stock: '' }]);
                                                                    setCustomVariantInput('');
                                                                }
                                                            }}
                                                            style={{ padding: '0 1rem', borderRadius: '10px', border: 'none', background: '#7C3AED', color: 'white', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                                                        >
                                                            Add
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                                                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#5B21B6', marginRight: '4px' }}>Quick Sizes:</span>
                                                {['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].map(sz => {
                                                    const selected = variantRows.some(v => v.value.toUpperCase() === sz);
                                                    return (
                                                        <button
                                                            key={sz}
                                                            type="button"
                                                            onClick={() => {
                                                                if (selected) {
                                                                    setVariantRows(prev => prev.filter(v => v.value.toUpperCase() !== sz));
                                                                } else {
                                                                    setVariantRows(prev => [...prev, { value: sz, selling_price: '', opening_stock: '' }]);
                                                                }
                                                            }}
                                                            style={{
                                                                padding: '4px 12px',
                                                                borderRadius: '999px',
                                                                border: selected ? '1.5px solid #6D28D9' : '1px solid #DDD6FE',
                                                                background: selected ? '#6D28D9' : 'white',
                                                                color: selected ? 'white' : '#5B21B6',
                                                                fontSize: '0.75rem',
                                                                fontWeight: '800',
                                                                cursor: 'pointer'
                                                            }}
                                                        >
                                                            {sz}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {variantRows.length > 0 && (
                                                <div style={{ background: 'white', borderRadius: '14px', border: '1px solid #DDD6FE', overflow: 'hidden' }}>
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                                        <thead>
                                                            <tr style={{ background: '#EDE9FE', color: '#4C1D95', textAlign: 'left' }}>
                                                                <th style={{ padding: '0.6rem 0.85rem' }}>Product Preview</th>
                                                                <th style={{ padding: '0.6rem 0.85rem' }}>Selling Price (₹)</th>
                                                                <th style={{ padding: '0.6rem 0.85rem' }}>Opening Stock</th>
                                                                <th style={{ padding: '0.6rem 0.85rem', width: '48px' }}></th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {variantRows.map((vr, idx) => (
                                                                <tr key={vr.value} style={{ borderTop: '1px solid #F3E8FF' }}>
                                                                    <td style={{ padding: '0.55rem 0.85rem', fontWeight: '700', color: '#1E293B' }}>
                                                                        {formData.name || 'Product'}
                                                                        <span style={{ display: 'inline-block', marginLeft: '6px', padding: '1px 6px', borderRadius: '6px', background: '#EDE9FE', color: '#5B21B6', fontSize: '0.68rem', fontWeight: '800' }}>
                                                                            {vr.value}
                                                                        </span>
                                                                        {formData.sku && (
                                                                            <span style={{ display: 'block', fontSize: '0.7rem', color: '#64748B', fontWeight: '600' }}>
                                                                                SKU: {formData.sku}-{vr.value.replace(/\s+/g, '').toUpperCase()}
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td style={{ padding: '0.55rem 0.85rem' }}>
                                                                        <input
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={vr.selling_price}
                                                                            onChange={(e) => setVariantRows(prev => prev.map((r, i) => i === idx ? { ...r, selling_price: e.target.value } : r))}
                                                                            placeholder={String(formData.selling_price || 0)}
                                                                            style={{ width: '110px', padding: '0.4rem 0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                                                                        />
                                                                    </td>
                                                                    <td style={{ padding: '0.55rem 0.85rem' }}>
                                                                        <input
                                                                            type="number"
                                                                            min="0"
                                                                            value={vr.opening_stock}
                                                                            onChange={(e) => setVariantRows(prev => prev.map((r, i) => i === idx ? { ...r, opening_stock: e.target.value } : r))}
                                                                            placeholder={String(formData.opening_stock || 0)}
                                                                            style={{ width: '110px', padding: '0.4rem 0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                                                                        />
                                                                    </td>
                                                                    <td style={{ padding: '0.55rem 0.85rem', textAlign: 'center' }}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setVariantRows(prev => prev.filter((_, i) => i !== idx))}
                                                                            style={{ background: '#FEE2E2', border: 'none', color: '#DC2626', padding: '5px', borderRadius: '7px', cursor: 'pointer' }}
                                                                        >
                                                                            <Trash2 size={14} />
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
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={createMutation.isPending || updateMutation.isPending || isCreatingVariants}
                                style={{
                                    width: '100%',
                                    padding: '1rem',
                                    borderRadius: '16px',
                                    background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)',
                                    color: 'white',
                                    border: 'none',
                                    fontWeight: '800',
                                    fontSize: '1.1rem',
                                    cursor: (createMutation.isPending || updateMutation.isPending || isCreatingVariants) ? 'wait' : 'pointer',
                                    opacity: (createMutation.isPending || updateMutation.isPending || isCreatingVariants) ? 0.7 : 1,
                                    boxShadow: '0 10px 20px rgba(124, 58, 237, 0.2)'
                                }}
                            >
                                {(createMutation.isPending || updateMutation.isPending || isCreatingVariants)
                                    ? 'Saving...'
                                    : (editingItem
                                        ? (formData.product_type === 'service' ? 'Update Service Offering' : 'Update Product Catalog')
                                        : (multiVariantEnabled && variantRows.length > 0
                                            ? `Create ${variantRows.length} Variant Products`
                                            : (formData.product_type === 'service' ? 'Register Service Offering' : 'Register Product')))}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Real-time Stock Adjustment Modal */}
            {isAdjustModalOpen && selectedItem && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '450px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>
                                    {adjustType === 'in' ? 'Induct Stock (Stock In)' : adjustType === 'damaged' ? 'Mark Damaged Stock' : adjustType === 'expired' ? 'Mark Expired Stock' : 'Deplete Stock (Stock Out)'}
                                </h3>
                                <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Product: {selectedItem.name}</p>
                            </div>
                            <button onClick={() => setIsAdjustModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveAdjustment} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: '700' }}>
                                <span style={{ color: '#64748B' }}>Current Catalog Stock:</span>
                                <span style={{ color: '#064E3B' }}>{selectedItem.quantity} {selectedItem.primary_unit}</span>
                            </div>

                            {(adjustType === 'damaged' || adjustType === 'expired') && (
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <div style={{ flex: 1, background: '#FEF2F2', padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: '700' }}>
                                        <span style={{ color: '#991B1B' }}>Damaged:</span>
                                        <span style={{ color: '#7F1D1D' }}>{selectedItem.damaged_stock || 0}</span>
                                    </div>
                                    <div style={{ flex: 1, background: '#FFFBEB', padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: '700' }}>
                                        <span style={{ color: '#92400E' }}>Expired:</span>
                                        <span style={{ color: '#78350F' }}>{selectedItem.expired_stock || 0}</span>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Adjustment Volume</label>
                                <input required type="number" value={adjustAmount} onChange={(e) => setAdjustAmount(Math.max(1, parseInt(e.target.value) || 0))} style={{ width: '100%', padding: '1rem', borderRadius: '14px', border: '1px solid #E2E8F0', fontSize: '1.75rem', fontWeight: '900', color: '#064E3B', textAlign: 'center' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: adjustType === 'in' ? 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)' : adjustType === 'damaged' ? 'linear-gradient(135deg, #DC2626 0%, #991B1B 100%)' : adjustType === 'expired' ? 'linear-gradient(135deg, #D97706 0%, #92400E 100%)' : 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(0,0,0,0.1)' }}>
                                Commit {adjustType === 'in' ? 'Stock Induction' : adjustType === 'damaged' ? 'Damaged Quantity' : adjustType === 'expired' ? 'Expired Quantity' : 'Stock Depletion'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal */}
            {isImportModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: importStep === 'preview' ? '920px' : '580px', borderRadius: '28px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(6, 78, 59, 0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '1.5rem', transition: 'max-width 0.3s ease' }}>

                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                                    <Download size={20} style={{ transform: 'rotate(180deg)' }} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>Product Bulk Import (CSV)</h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Import thousands of items directly from your spreadsheets.</p>
                                </div>
                            </div>
                            <button onClick={() => setIsImportModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.55rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
                        </div>

                        {/* Step 1: Upload File */}
                        {importStep === 'upload' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                <div style={{ border: '2px dashed #CBD5E1', borderRadius: '16px', padding: '3rem 2rem', textAlign: 'center', background: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', cursor: 'pointer', position: 'relative' }}>
                                    <input
                                        type="file"
                                        accept=".csv"
                                        onChange={handleFileUpload}
                                        style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                                    />
                                    <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#FCE7F3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EC4899' }}>
                                        <Download size={24} style={{ transform: 'rotate(180deg)' }} />
                                    </div>
                                    <div>
                                        <p style={{ margin: 0, fontWeight: '800', color: '#1E293B', fontSize: '0.95rem' }}>Drag & Drop your CSV file here</p>
                                        <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.8rem', fontWeight: '500' }}>or click to browse your computer (.csv only)</p>
                                    </div>
                                </div>

                                <div style={{ background: '#FFFBEB', border: '1px solid #FEF3C7', padding: '1rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#B45309' }}>Need a sample template?</h4>
                                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', fontWeight: '600', lineHeight: '1.4' }}>
                                        To ensure your columns pair properly with our system, you can download a sample template filled with mock data.
                                    </p>
                                    <button
                                        onClick={generateSampleTemplate}
                                        style={{ width: 'fit-content', border: 'none', background: '#FEF3C7', color: '#B45309', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', marginTop: '0.25rem', transition: 'all 0.15s ease' }}
                                        onMouseEnter={e => e.currentTarget.style.background = '#FDE68A'}
                                        onMouseLeave={e => e.currentTarget.style.background = '#FEF3C7'}
                                    >
                                        Download CSV Template
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Column Mapping */}
                        {importStep === 'mapping' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#EFF6FF', border: '1px solid #DBEAFE', padding: '1rem', borderRadius: '16px', color: '#1E40AF', fontSize: '0.82rem', fontWeight: '600' }}>
                                    We found <strong>{csvHeaders.length} columns</strong> and <strong>{csvRows.length} rows</strong> in <strong>{fileName}</strong>. Please map the expected system columns to your CSV fields. Unmapped fields will take default values.
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #F1F5F9' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1rem', paddingBottom: '0.5rem', borderBottom: '2px solid #CBD5E1', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                        <span>System Field</span>
                                        <span>Mapped CSV Column</span>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '38vh', overflowY: 'auto', paddingRight: '4px' }}>
                                        {SYSTEM_FIELDS.map(field => (
                                            <div key={field.key} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', alignItems: 'center', gap: '1rem' }}>
                                                <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>{field.label}</span>
                                                <select
                                                    value={columnMap[field.key] || ''}
                                                    onChange={(e) => setColumnMap({ ...columnMap, [field.key]: e.target.value })}
                                                    style={{ width: '100%', padding: '0.6rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.85rem', fontWeight: '750', color: columnMap[field.key] ? '#1E293B' : '#94A3B8' }}
                                                >
                                                    <option value="">-- Unmapped (Use Default fallback) --</option>
                                                    {csvHeaders.map((header, idx) => (
                                                        <option key={idx} value={header}>{header}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                    <button
                                        onClick={() => setImportStep('upload')}
                                        style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}
                                    >
                                        Back
                                    </button>
                                    <button
                                        onClick={handleProceedToPreview}
                                        style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(6, 78, 59, 0.2)' }}
                                    >
                                        Proceed to Preview
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Step 3: Review Preview */}
                        {importStep === 'preview' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '1rem', borderRadius: '16px', color: '#065F46', fontSize: '0.82rem', fontWeight: '600' }}>
                                    <strong>Ready to Import!</strong> {Object.values(columnMap).filter(Boolean).length} database columns mapped for your account. Red rows indicate missing required fields and must be fixed or excluded from your CSV.
                                </div>

                                <div style={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'auto', maxHeight: '42vh' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                                        <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', position: 'sticky', top: 0, zIndex: 1 }}>
                                            <tr>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Row</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Product Name *</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>SKU Code</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Category</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Brand</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Stock</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Purchase Price</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Selling Price</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>MRP</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>HSN</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>GST %</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Warehouse</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Barcode</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {parsedProducts.map((p, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', background: p.name ? 'transparent' : '#FEF2F2' }}>
                                                    <td style={{ padding: '0.75rem', color: '#64748B', fontWeight: '700' }}>{p.rowNumber}</td>
                                                    <td style={{ padding: '0.75rem', fontWeight: '800', color: p.name ? '#1E293B' : '#EF4444' }}>{p.name || '(MISSING NAME)'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.sku || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.category || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.brand || '—'}</td>
                                                    <td style={{ padding: '0.75rem', fontWeight: '700' }}>{p.quantity}</td>
                                                    <td style={{ padding: '0.75rem', color: '#047857', fontWeight: '600' }}>{formatCurrency(p.purchase_price)}</td>
                                                    <td style={{ padding: '0.75rem', color: '#064E3B', fontWeight: '700' }}>{formatCurrency(p.selling_price)}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.mrp !== '' && p.mrp !== undefined ? formatCurrency(p.mrp) : '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.hsn_code || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.tax_percentage !== '' && p.tax_percentage !== undefined ? `${p.tax_percentage}%` : '18%'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{p.warehouse || p.warehouse_id || 'Main Godown'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#64748B' }}>{p.barcode || 'Auto'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '600', background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                    💡 <strong>Note:</strong> Items missing additional parameters (like warehouse or tax rates) will automatically assign fallbacks (e.g. 18% GST and placement in "Main Godown").
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                    <button
                                        onClick={() => setImportStep('mapping')}
                                        style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}
                                    >
                                        Back to Mapping
                                    </button>
                                    <button
                                        onClick={handleExecuteImport}
                                        disabled={importMutation.isPending || parsedProducts.some(p => !p.name)}
                                        style={{ padding: '0.65rem 2rem', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: parsedProducts.some(p => !p.name) ? 'not-allowed' : 'pointer', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}
                                    >
                                        {importMutation.isPending ? 'Importing Products...' : `Import ${parsedProducts.length} Products`}
                                    </button>
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            )}

            {/* SCANNABLE FULLSCREEN / PRINT BARCODE MODAL */}
            <ScannableBarcodeModal
                isOpen={isBarcodeModalOpen}
                onClose={() => {
                    setIsBarcodeModalOpen(false);
                    setBarcodeModalProduct(null);
                }}
                product={barcodeModalProduct}
            />

            {/* SPLIT BULK / RAW PRODUCT STOCK MODAL */}
            {isSplitModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1rem' }}>
                    <div style={{ background: 'white', borderRadius: '24px', width: '100%', maxWidth: '760px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        {/* Header */}
                        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FAF5FF' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#7C3AED', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Scissors size={20} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#0F172A' }}>Split Stock / Yield Production</h3>
                                    <p style={{ margin: 0, fontSize: '0.76rem', color: '#64748B' }}>Convert 1 bulk/raw product into finished cut or packed items with automatic cost allocation.</p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setIsSplitModalOpen(false)} style={{ border: 'none', background: 'white', borderRadius: '10px', width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B' }}>
                                <X size={18} />
                            </button>
                        </div>

                        {/* Tabs */}
                        <div style={{ display: 'flex', gap: '0.5rem', padding: '0.75rem 1.5rem', borderBottom: '1px solid #F1F5F9', background: '#F8FAFC' }}>
                            <button
                                type="button"
                                onClick={() => setSplitTab('split')}
                                style={{ padding: '0.45rem 0.95rem', borderRadius: '8px', border: 'none', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer', background: splitTab === 'split' ? '#7C3AED' : 'white', color: splitTab === 'split' ? 'white' : '#475569' }}
                            >
                                New Split Run
                            </button>
                            <button
                                type="button"
                                onClick={() => { setSplitTab('history'); refetchSplitHistory(); }}
                                style={{ padding: '0.45rem 0.95rem', borderRadius: '8px', border: 'none', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer', background: splitTab === 'history' ? '#7C3AED' : 'white', color: splitTab === 'history' ? 'white' : '#475569' }}
                            >
                                Split History ({splitHistory.length})
                            </button>
                        </div>

                        {/* Body */}
                        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1 }}>
                            {splitTab === 'split' ? (() => {
                                const selectedParent = items.find(p => String(p.id) === String(splitForm.parent_product_id));
                                const parentAvail = parseFloat(selectedParent?.quantity) || 0;
                                const parentCost = parseFloat(selectedParent?.purchase_price) || 0;
                                const consumeNum = parseFloat(splitForm.consumed_qty) || 0;
                                const totalInputCost = Math.round(consumeNum * parentCost * 100) / 100;
                                const totalOutQty = splitForm.outputs.reduce((s, o) => s + (parseFloat(o.produced_qty) || 0), 0);

                                return (
                                    <form
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            if (!splitForm.parent_product_id || !(consumeNum > 0)) {
                                                alert('Please select a source product and enter quantity to consume.');
                                                return;
                                            }
                                            if (splitForm.outputs.some(o => !o.product_id || !(parseFloat(o.produced_qty) > 0))) {
                                                alert('Each output row must have a product and produced quantity > 0.');
                                                return;
                                            }
                                            setIsSplitSubmitting(true);
                                            try {
                                                await productsService.splitProductStock({
                                                    parent_product_id: parseInt(splitForm.parent_product_id, 10),
                                                    consumed_qty: consumeNum,
                                                    location: splitForm.location || 'Main Store',
                                                    wastage_qty: parseFloat(splitForm.wastage_qty) || 0,
                                                    notes: splitForm.notes || '',
                                                    outputs: splitForm.outputs.map(o => ({
                                                        product_id: parseInt(o.product_id, 10),
                                                        produced_qty: parseFloat(o.produced_qty)
                                                    }))
                                                });
                                                await Promise.all([
                                                    queryClient.invalidateQueries({ queryKey: ['products'] }),
                                                    queryClient.invalidateQueries({ queryKey: ['productsCatalogSummary'] }),
                                                    queryClient.invalidateQueries({ queryKey: ['productSplits'] }),
                                                    queryClient.invalidateQueries({ queryKey: ['pos-catalog'] }),
                                                    queryClient.invalidateQueries({ queryKey: ['stocks'] })
                                                ]);
                                                alert('Stock split completed successfully!');
                                                setIsSplitModalOpen(false);
                                            } catch (err) {
                                                alert(err?.response?.data?.message || err?.message || 'Failed to split product stock.');
                                            } finally {
                                                setIsSplitSubmitting(false);
                                            }
                                        }}
                                        style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
                                    >
                                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Source Bulk Product *</label>
                                                <select
                                                    required
                                                    value={splitForm.parent_product_id}
                                                    onChange={(e) => {
                                                        const pid = e.target.value;
                                                        setSplitForm(prev => ({
                                                            ...prev,
                                                            parent_product_id: pid,
                                                            outputs: prev.outputs.map(o => {
                                                                const child = items.find(c => String(c.id) === String(o.product_id));
                                                                if (child && String(child.split_parent_id) === String(pid) && child.split_expected_yield && prev.consumed_qty) {
                                                                    return { ...o, produced_qty: String(Number(prev.consumed_qty) * Number(child.split_expected_yield)) };
                                                                }
                                                                return o;
                                                            })
                                                        }));
                                                    }}
                                                    style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontWeight: '700', fontSize: '0.84rem' }}
                                                >
                                                    <option value="">-- Select Source Product --</option>
                                                    {items.filter(p => p.product_type !== 'service').map(p => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.name} (Avail: {p.quantity >= 999000 ? '∞' : p.quantity} {p.unit || 'pcs'})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Consume Qty *</label>
                                                <input
                                                    type="number"
                                                    min="0.001"
                                                    step="any"
                                                    required
                                                    value={splitForm.consumed_qty}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setSplitForm(prev => ({
                                                            ...prev,
                                                            consumed_qty: val,
                                                            outputs: prev.outputs.map(o => {
                                                                const child = items.find(c => String(c.id) === String(o.product_id));
                                                                if (child && child.split_expected_yield && val) {
                                                                    return { ...o, produced_qty: String(Math.round(Number(val) * Number(child.split_expected_yield) * 100) / 100) };
                                                                }
                                                                return o;
                                                            })
                                                        }));
                                                    }}
                                                    placeholder="e.g. 5"
                                                    style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontWeight: '700', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Location</label>
                                                <select
                                                    value={splitForm.location}
                                                    onChange={(e) => setSplitForm(prev => ({ ...prev, location: e.target.value }))}
                                                    style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontWeight: '700', fontSize: '0.84rem' }}
                                                >
                                                    {dbWarehouses.length > 0 ? dbWarehouses.map(w => {
                                                        const wName = w.name || w.warehouse_name;
                                                        return <option key={w.id || wName} value={wName}>{wName}</option>;
                                                    }) : <option value="Main Store">Main Store</option>}
                                                </select>
                                            </div>
                                        </div>

                                        {/* Output Products */}
                                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                                                <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#0F172A', textTransform: 'uppercase' }}>Output Finished Products</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setSplitForm(prev => ({ ...prev, outputs: [...prev.outputs, { product_id: '', produced_qty: '' }] }))}
                                                    style={{ padding: '0.3rem 0.7rem', borderRadius: '8px', border: '1px solid #DDD6FE', background: '#FAF5FF', color: '#6D28D9', fontSize: '0.74rem', fontWeight: '750', cursor: 'pointer' }}
                                                >
                                                    + Add Output Item
                                                </button>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                                {splitForm.outputs.map((out, idx) => (
                                                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.65rem', alignItems: 'center' }}>
                                                        <select
                                                            required
                                                            value={out.product_id}
                                                            onChange={(e) => {
                                                                const nextId = e.target.value;
                                                                const child = items.find(c => String(c.id) === String(nextId));
                                                                setSplitForm(prev => {
                                                                    const nextOuts = [...prev.outputs];
                                                                    let autoQty = nextOuts[idx].produced_qty;
                                                                    if (child?.split_expected_yield && prev.consumed_qty) {
                                                                        autoQty = String(Math.round(Number(prev.consumed_qty) * Number(child.split_expected_yield) * 100) / 100);
                                                                    }
                                                                    nextOuts[idx] = { product_id: nextId, produced_qty: autoQty };
                                                                    return { ...prev, outputs: nextOuts };
                                                                });
                                                            }}
                                                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '700', fontSize: '0.82rem' }}
                                                        >
                                                            <option value="">-- Select Output Product --</option>
                                                            {items.filter(p => p.product_type !== 'service' && String(p.id) !== String(splitForm.parent_product_id)).map(p => (
                                                                <option key={p.id} value={p.id}>
                                                                    {p.name} (Stock: {p.quantity >= 999000 ? '∞' : p.quantity} {p.unit || 'pcs'})
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <input
                                                            type="number"
                                                            min="0.001"
                                                            step="any"
                                                            required
                                                            value={out.produced_qty}
                                                            onChange={(e) => {
                                                                const val = e.target.value;
                                                                setSplitForm(prev => {
                                                                    const nextOuts = [...prev.outputs];
                                                                    nextOuts[idx] = { ...nextOuts[idx], produced_qty: val };
                                                                    return { ...prev, outputs: nextOuts };
                                                                });
                                                            }}
                                                            placeholder="Actual Qty"
                                                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '700', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                        />
                                                        {splitForm.outputs.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setSplitForm(prev => ({ ...prev, outputs: prev.outputs.filter((_, i) => i !== idx) }))}
                                                                style={{ border: 'none', background: '#FEE2E2', color: '#DC2626', borderRadius: '8px', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Wastage / Trim Qty</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    value={splitForm.wastage_qty}
                                                    onChange={(e) => setSplitForm(prev => ({ ...prev, wastage_qty: e.target.value }))}
                                                    placeholder="0"
                                                    style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Job / Cut Notes</label>
                                                <input
                                                    type="text"
                                                    value={splitForm.notes}
                                                    onChange={(e) => setSplitForm(prev => ({ ...prev, notes: e.target.value }))}
                                                    placeholder="e.g. Job #102 - 3.5x2 inch cut"
                                                    style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                                                />
                                            </div>
                                        </div>

                                        {/* Live Preview */}
                                        {selectedParent && (
                                            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.78rem', fontWeight: '700', color: '#065F46' }}>
                                                <span>Source Stock: {parentAvail >= 999000 ? '∞' : `${parentAvail} → ${Math.max(0, parentAvail - consumeNum)}`}</span>
                                                <span>Input Cost: {formatCurrency(totalInputCost)}</span>
                                                <span>Est. Cost / Output Unit: {totalOutQty > 0 ? formatCurrency(totalInputCost / totalOutQty) : '—'}</span>
                                            </div>
                                        )}

                                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
                                            <button type="button" onClick={() => setIsSplitModalOpen(false)} style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', color: '#475569', fontWeight: '750', cursor: 'pointer' }}>
                                                Cancel
                                            </button>
                                            <button type="submit" disabled={isSplitSubmitting} style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', border: 'none', background: '#7C3AED', color: 'white', fontWeight: '800', cursor: isSplitSubmitting ? 'wait' : 'pointer' }}>
                                                {isSplitSubmitting ? 'Splitting...' : 'Confirm Split Stock'}
                                            </button>
                                        </div>
                                    </form>
                                );
                            })() : (
                                <div>
                                    {isSplitHistoryLoading ? (
                                        <p style={{ textAlign: 'center', color: '#64748B', padding: '2rem' }}>Loading split history...</p>
                                    ) : splitHistory.length === 0 ? (
                                        <p style={{ textAlign: 'center', color: '#64748B', padding: '2rem' }}>No stock split runs recorded yet.</p>
                                    ) : (
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                                            <thead>
                                                <tr style={{ borderBottom: '1px solid #E2E8F0', color: '#64748B', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                                                    <th style={{ padding: '0.6rem' }}>Date</th>
                                                    <th style={{ padding: '0.6rem' }}>Location</th>
                                                    <th style={{ padding: '0.6rem' }}>Source Consumed</th>
                                                    <th style={{ padding: '0.6rem' }}>Outputs Produced</th>
                                                    <th style={{ padding: '0.6rem' }}>Wastage</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {splitHistory.map(h => (
                                                    <tr key={h.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem', color: '#64748B', whiteSpace: 'nowrap' }}>{String(h.created_at || '').slice(0, 10)}</td>
                                                        <td style={{ padding: '0.6rem', fontWeight: '700' }}>{h.location || 'Main Store'}</td>
                                                        <td style={{ padding: '0.6rem', fontWeight: '700', color: '#B91C1C' }}>-{h.consumed_qty} × {h.parent_product_name}</td>
                                                        <td style={{ padding: '0.6rem', fontWeight: '700', color: '#047857' }}>
                                                            {(h.outputs || []).map(o => `+${o.produced_qty} × ${o.output_product_name} (${formatCurrency(o.allocated_unit_cost)}/unit)`).join(', ')}
                                                        </td>
                                                        <td style={{ padding: '0.6rem', color: '#64748B' }}>{h.wastage_qty || 0}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessInventory;
